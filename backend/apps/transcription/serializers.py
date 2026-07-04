from rest_framework import serializers
from apps.users.serializers import UserSerializer
from apps.media_assets.serializers import MediaAssetSerializer
from .models import TranscriptionJob
from .services import AUDIO_VIDEO_TYPES, normalize_language_hint


class TranscriptionJobSerializer(serializers.ModelSerializer):
    created_by_detail = UserSerializer(source='created_by', read_only=True)
    media_asset_detail = MediaAssetSerializer(source='media_asset', read_only=True)

    class Meta:
        model = TranscriptionJob
        fields = [
            'id', 'title', 'media_asset', 'media_asset_detail',
            'status', 'result_text', 'segments', 'language_detected',
            'created_by', 'created_by_detail',
            'created_at', 'updated_at', 'error_message',
        ]
        read_only_fields = ['id', 'status', 'result_text', 'segments', 'language_detected',
                            'created_by', 'created_at', 'updated_at', 'error_message']


class TranscriptionJobCreateSerializer(serializers.ModelSerializer):
    language = serializers.CharField(
        default='auto',
        required=False,
        allow_blank=True,
        write_only=True,
    )

    class Meta:
        model = TranscriptionJob
        fields = ['title', 'media_asset', 'language']

    def validate_language(self, value):
        try:
            return normalize_language_hint(value)
        except ValueError as exc:
            raise serializers.ValidationError(str(exc)) from exc

    def validate_media_asset(self, media_asset):
        if media_asset.asset_type not in AUDIO_VIDEO_TYPES:
            mime_type = (media_asset.mime_type or '').lower()
            if not (mime_type.startswith('audio/') or mime_type.startswith('video/')):
                raise serializers.ValidationError('Only audio and video assets can be transcribed.')

        if not media_asset.file:
            raise serializers.ValidationError('Media asset does not have a file attached.')

        try:
            media_asset.file.path
        except NotImplementedError as exc:
            raise serializers.ValidationError('Transcription requires a locally stored media file.') from exc

        return media_asset

    def create(self, validated_data):
        validated_data.pop('language', None)
        validated_data['created_by'] = self.context['request'].user
        validated_data['status'] = TranscriptionJob.STATUS_PENDING
        return super().create(validated_data)


class TranscriptionJobUpdateSerializer(serializers.ModelSerializer):
    """Used internally or by admin to update job status."""
    class Meta:
        model = TranscriptionJob
        fields = ['status', 'result_text', 'segments', 'language_detected', 'error_message']
        extra_kwargs = {field: {'required': False} for field in fields}
