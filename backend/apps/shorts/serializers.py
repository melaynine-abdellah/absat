from rest_framework import serializers

from apps.users.serializers import UserSerializer
from apps.media_assets.serializers import MediaAssetSerializer
from .models import ShortClip, ShortsJob


class ShortClipSerializer(serializers.ModelSerializer):
    output_url = serializers.SerializerMethodField()
    duration = serializers.FloatField(read_only=True)

    class Meta:
        model = ShortClip
        fields = [
            'id', 'order', 'title', 'start_time', 'end_time', 'duration',
            'score', 'hook_sentence', 'virality_reason',
            'output_file', 'output_url', 'error_message',
        ]

    def get_output_url(self, obj):
        if not obj.output_file:
            return None
        request = self.context.get('request')
        return request.build_absolute_uri(obj.output_file.url) if request else obj.output_file.url


class ShortsJobSerializer(serializers.ModelSerializer):
    created_by_detail = UserSerializer(source='created_by', read_only=True)
    source_detail = MediaAssetSerializer(source='source_asset', read_only=True)
    clips = ShortClipSerializer(many=True, read_only=True)

    class Meta:
        model = ShortsJob
        fields = [
            'id', 'title', 'source_type', 'source_asset', 'source_detail',
            'youtube_url', 'num_clips', 'aspect_ratio', 'language',
            'status', 'stage', 'content_type', 'language_detected', 'duration_seconds',
            'clips', 'created_by', 'created_by_detail',
            'created_at', 'updated_at', 'error_message',
        ]
        read_only_fields = [
            'id', 'status', 'stage', 'content_type', 'language_detected', 'duration_seconds',
            'clips', 'created_by', 'created_at', 'updated_at', 'error_message',
        ]


class ShortsJobCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = ShortsJob
        fields = [
            'title', 'source_type', 'source_asset', 'youtube_url',
            'num_clips', 'aspect_ratio', 'language',
        ]
        extra_kwargs = {
            'title': {'required': False},
            'source_type': {'required': False},
            'source_asset': {'required': False},
            'youtube_url': {'required': False, 'allow_blank': True},
            'num_clips': {'required': False},
            'aspect_ratio': {'required': False},
            'language': {'required': False, 'allow_blank': True},
        }

    def validate_source_asset(self, asset):
        if asset is None:
            return asset
        is_video = (asset.asset_type == 'video') or (asset.mime_type or '').lower().startswith('video/')
        if not is_video:
            raise serializers.ValidationError('The source asset must be a video.')
        if not asset.file:
            raise serializers.ValidationError('The source asset has no file attached.')
        try:
            asset.file.path
        except NotImplementedError as exc:
            raise serializers.ValidationError('The source asset must be stored locally.') from exc
        return asset

    def validate_num_clips(self, value):
        if value < 1 or value > 10:
            raise serializers.ValidationError('Number of clips must be between 1 and 10.')
        return value

    def validate(self, attrs):
        source_type = attrs.get('source_type', ShortsJob.SOURCE_ASSET)
        if source_type == ShortsJob.SOURCE_ASSET:
            if not attrs.get('source_asset'):
                raise serializers.ValidationError(
                    {'source_asset': 'A source video asset is required.'}
                )
        else:
            if not (attrs.get('youtube_url') or '').strip():
                raise serializers.ValidationError(
                    {'youtube_url': 'A YouTube URL is required for this source type.'}
                )
        return attrs

    def create(self, validated_data):
        validated_data['created_by'] = self.context['request'].user
        validated_data['status'] = ShortsJob.STATUS_PENDING
        if not validated_data.get('title'):
            asset = validated_data.get('source_asset')
            validated_data['title'] = (
                getattr(asset, 'title', None) or 'AI Shorts'
            )
        return super().create(validated_data)
