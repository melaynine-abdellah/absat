from rest_framework import serializers
from apps.users.serializers import UserSerializer
from .models import TranslationJob


class TranslationJobSerializer(serializers.ModelSerializer):
    created_by_detail = UserSerializer(source='created_by', read_only=True)

    class Meta:
        model = TranslationJob
        fields = [
            'id', 'title', 'source_language', 'target_language', 'source_text', 'translated_text',
            'status', 'created_by', 'created_by_detail',
            'created_at', 'updated_at', 'error_message',
        ]
        read_only_fields = ['id', 'translated_text', 'status', 'created_by',
                            'created_at', 'updated_at', 'error_message']


class TranslationJobCreateSerializer(serializers.ModelSerializer):
    title = serializers.CharField(required=False, max_length=255)
    target_language = serializers.CharField(default='ar', required=False)

    class Meta:
        model = TranslationJob
        fields = ['title', 'source_language', 'source_text', 'target_language']

    def validate_source_language(self, value):
        if value not in ('ar', 'en', 'fr'):
            raise serializers.ValidationError('source_language must be "ar", "en", or "fr".')
        return value

    def validate_target_language(self, value):
        if value not in ('ar', 'en', 'fr'):
            raise serializers.ValidationError('target_language must be "ar", "en", or "fr".')
        return value

    def create(self, validated_data):
        source_text = validated_data['source_text']
        target_language = validated_data.get('target_language', 'ar')
        if not validated_data.get('title'):
            validated_data['title'] = source_text[:80].strip()
        validated_data['created_by'] = self.context['request'].user

        try:
            from deep_translator import GoogleTranslator
            translated = GoogleTranslator(
                source=validated_data['source_language'],
                target=target_language,
            ).translate(source_text)
            validated_data['translated_text'] = translated or ''
            validated_data['status'] = TranslationJob.STATUS_COMPLETED
        except Exception as exc:
            validated_data['translated_text'] = ''
            validated_data['status'] = TranslationJob.STATUS_FAILED
            validated_data['error_message'] = str(exc)

        return super().create(validated_data)


class TranslationJobUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = TranslationJob
        fields = ['status', 'translated_text', 'error_message']
        extra_kwargs = {field: {'required': False} for field in fields}
