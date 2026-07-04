from rest_framework import serializers
from apps.users.serializers import UserSerializer
from apps.media_assets.serializers import MediaAssetSerializer
from .models import DubbingJob
from .services import DEFAULT_VOICES


AUDIO_VIDEO_TYPES = {'audio', 'video'}


class DubbingJobSerializer(serializers.ModelSerializer):
    created_by_detail = UserSerializer(source='created_by', read_only=True)
    media_asset_detail = MediaAssetSerializer(source='media_asset', read_only=True)
    output_url = serializers.SerializerMethodField()
    subtitle_url = serializers.SerializerMethodField()

    class Meta:
        model = DubbingJob
        fields = [
            'id', 'title', 'media_asset', 'media_asset_detail',
            'source_language', 'target_language', 'voice',
            'status', 'language_detected', 'segments',
            'output_file', 'output_url', 'subtitle_file', 'subtitle_url',
            'created_by', 'created_by_detail',
            'created_at', 'updated_at', 'error_message',
        ]
        read_only_fields = [
            'id', 'status', 'language_detected', 'segments',
            'output_file', 'subtitle_file', 'created_by',
            'created_at', 'updated_at', 'error_message',
        ]

    def _abs_url(self, file_field):
        if not file_field:
            return None
        request = self.context.get('request')
        url = file_field.url
        return request.build_absolute_uri(url) if request else url

    def get_output_url(self, obj):
        return self._abs_url(obj.output_file)

    def get_subtitle_url(self, obj):
        return self._abs_url(obj.subtitle_file)


class DubbingJobCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = DubbingJob
        fields = ['title', 'media_asset', 'source_language', 'target_language', 'voice']
        extra_kwargs = {
            'title': {'required': False},
            'source_language': {'required': False},
            'target_language': {'required': False},
            'voice': {'required': False, 'allow_blank': True},
        }

    def validate_source_language(self, value):
        if value and value not in ('auto', 'ar', 'fr', 'en'):
            raise serializers.ValidationError('source_language must be auto, ar, fr, or en.')
        return value or 'auto'

    def validate_target_language(self, value):
        if value and value not in ('ar', 'fr', 'en'):
            raise serializers.ValidationError('target_language must be ar, fr, or en.')
        return value or 'ar'

    def validate_media_asset(self, media_asset):
        if media_asset.asset_type not in AUDIO_VIDEO_TYPES:
            mime_type = (media_asset.mime_type or '').lower()
            if not (mime_type.startswith('audio/') or mime_type.startswith('video/')):
                raise serializers.ValidationError('Only audio and video assets can be dubbed.')
        if not media_asset.file:
            raise serializers.ValidationError('Media asset does not have a file attached.')
        try:
            media_asset.file.path
        except NotImplementedError as exc:
            raise serializers.ValidationError('Dubbing requires a locally stored media file.') from exc
        return media_asset

    def create(self, validated_data):
        validated_data['created_by'] = self.context['request'].user
        validated_data['status'] = DubbingJob.STATUS_PENDING
        target = validated_data.get('target_language', 'ar')
        if not validated_data.get('voice'):
            validated_data['voice'] = DEFAULT_VOICES.get(target, DEFAULT_VOICES['ar'])
        if not validated_data.get('title'):
            asset = validated_data.get('media_asset')
            base = getattr(asset, 'title', None) or 'Dubbing'
            validated_data['title'] = f'{base} → {target.upper()}'
        return super().create(validated_data)
