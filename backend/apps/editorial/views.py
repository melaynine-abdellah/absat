import logging

from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from .permissions import CanUseEditorialAssistant
from .serializers import (
    EditorialSuggestSerializer,
    EditorialChatSerializer,
    EditorialCompareSerializer,
)
from .services import (
    list_available_models,
    get_editorial_suggestions,
    get_editorial_chat_response,
    get_editorial_compare_responses,
)

logger = logging.getLogger(__name__)


def _log(user, action, description, request):
    try:
        from apps.activity.utils import log_activity
        log_activity(user=user, action=action, description=description, request=request)
    except Exception:
        pass


class EditorialModelsView(APIView):
    """
    GET /api/editorial/models/
    Returns the list of available models from ollamafreeapi (or fallback list).
    """
    permission_classes = [CanUseEditorialAssistant]

    def get(self, request):
        models = list_available_models()
        return Response({'models': models})


class EditorialSuggestView(APIView):
    """
    POST /api/editorial/suggest/
    Body: { "article_draft": "...", "model_id": "deepseek-r1:latest" }
    """
    permission_classes = [CanUseEditorialAssistant]

    def post(self, request):
        serializer = EditorialSuggestSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        article_draft = serializer.validated_data['article_draft']
        model_id      = serializer.validated_data.get('model_id') or None

        try:
            result = get_editorial_suggestions(article_draft, model_id=model_id)
        except RuntimeError as exc:
            logger.error('Editorial suggest config error: %s', exc)
            return Response({'detail': str(exc)}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        except ValueError as exc:
            logger.error('Editorial suggest parse error: %s', exc)
            return Response({'detail': str(exc)}, status=status.HTTP_502_BAD_GATEWAY)
        except Exception as exc:
            logger.exception('Editorial suggest unexpected error: %s', exc)
            return Response(
                {'detail': 'The AI assistant encountered an error. Please try again.'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        _log(request.user, 'editorial_suggest',
             f'Editor used AI Suggest (model: {model_id or "default"}).', request)
        return Response(result, status=status.HTTP_200_OK)


class EditorialChatView(APIView):
    """
    POST /api/editorial/chat/
    Body: { "messages": [...], "mode": "chat|analyze|fact_check", "model_id": "..." }
    """
    permission_classes = [CanUseEditorialAssistant]

    def post(self, request):
        serializer = EditorialChatSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        messages = serializer.validated_data['messages']
        mode     = serializer.validated_data.get('mode', 'chat')
        model_id = serializer.validated_data.get('model_id') or None
        think    = serializer.validated_data.get('think', False)

        try:
            reply = get_editorial_chat_response(messages, mode=mode, model_id=model_id, think=think)
        except RuntimeError as exc:
            logger.error('Editorial chat config error: %s', exc)
            return Response({'detail': str(exc)}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        except Exception as exc:
            logger.exception('Editorial chat unexpected error: %s', exc)
            return Response(
                {'detail': 'The AI assistant encountered an error. Please try again.'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        _log(request.user, 'editorial_chat',
             f'Editor used AI Chat (mode: {mode}, model: {model_id or "default"}).', request)
        return Response({'reply': reply}, status=status.HTTP_200_OK)


class EditorialCompareView(APIView):
    """
    POST /api/editorial/compare/
    Body: { "messages": [...], "mode": "...", "model_ids": ["m1", "m2", ...] }
    Returns: { "results": [{"model_id", "label", "reply", "error"}, ...] }
    Calls all models in parallel.
    """
    permission_classes = [CanUseEditorialAssistant]

    def post(self, request):
        serializer = EditorialCompareSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        messages   = serializer.validated_data['messages']
        mode       = serializer.validated_data.get('mode', 'chat')
        model_ids  = serializer.validated_data['model_ids']

        try:
            results = get_editorial_compare_responses(messages, mode=mode, model_ids=model_ids)
        except Exception as exc:
            logger.exception('Editorial compare unexpected error: %s', exc)
            return Response(
                {'detail': 'Compare failed. Please try again.'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        _log(request.user, 'editorial_chat',
             f'Editor compared {len(model_ids)} models (mode: {mode}).', request)
        return Response({'results': results}, status=status.HTTP_200_OK)
