from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.parsers import MultiPartParser, FormParser

from .permissions import CanUseLiveTranslate
from .services import translate_chunk


class LiveTranslateChunkView(APIView):
    """
    POST /api/live-translate/chunk/  (multipart)
      audio            — short audio blob (webm/ogg/wav/mp4)
      target_language  — ar | fr | en  (default ar)
      source_language  — auto | ar | fr | en  (default auto)

    Returns {original, translated, language_detected}. Stateless.
    """
    parser_classes = [MultiPartParser, FormParser]
    permission_classes = [CanUseLiveTranslate]

    def post(self, request):
        audio = request.FILES.get('audio')
        if not audio:
            return Response({'detail': 'No audio chunk provided.'}, status=status.HTTP_400_BAD_REQUEST)

        target = request.data.get('target_language', 'ar')
        source = request.data.get('source_language', 'auto')

        try:
            result = translate_chunk(audio, source_language=source, target_language=target)
        except ValueError as exc:
            return Response({'detail': str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except Exception as exc:  # noqa: BLE001 — report engine errors to the client
            return Response({'detail': str(exc)}, status=status.HTTP_503_SERVICE_UNAVAILABLE)

        return Response(result, status=status.HTTP_200_OK)
