from rest_framework import serializers


class EditorialSuggestSerializer(serializers.Serializer):
    article_draft = serializers.CharField(
        min_length=20,
        max_length=50_000,
        error_messages={
            'blank': 'Article draft cannot be empty.',
            'min_length': 'Please provide at least 20 characters.',
        },
    )
    model_id = serializers.CharField(required=False, allow_blank=True, default='')


class EditorialResponseSerializer(serializers.Serializer):
    suggested_articles = serializers.ListField(child=serializers.CharField())
    suggested_titles   = serializers.ListField(child=serializers.CharField())


class ChatMessageSerializer(serializers.Serializer):
    role    = serializers.ChoiceField(choices=['user', 'assistant'])
    content = serializers.CharField(min_length=1, max_length=50_000)


class EditorialChatSerializer(serializers.Serializer):
    messages = serializers.ListField(
        child=ChatMessageSerializer(),
        min_length=1,
        max_length=50,
    )
    mode     = serializers.ChoiceField(
        choices=['chat', 'analyze', 'fact_check'],
        default='chat',
        required=False,
    )
    model_id = serializers.CharField(required=False, allow_blank=True, default='')
    think    = serializers.BooleanField(required=False, default=False)


class EditorialCompareSerializer(serializers.Serializer):
    messages  = serializers.ListField(
        child=ChatMessageSerializer(),
        min_length=1,
        max_length=20,
    )
    mode      = serializers.ChoiceField(
        choices=['chat', 'analyze', 'fact_check'],
        default='chat',
        required=False,
    )
    model_ids = serializers.ListField(
        child=serializers.CharField(),
        min_length=2,
        max_length=6,
    )
    think     = serializers.BooleanField(required=False, default=False)
