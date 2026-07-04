from rest_framework import serializers
from apps.users.serializers import UserSerializer
from apps.media_assets.serializers import MediaAssetSerializer
from .models import VoiceCloneJob


AUDIO_VIDEO_TYPES = {'audio', 'video'}


def _validate_audio(asset, field_name):
    if asset.asset_type not in AUDIO_VIDEO_TYPES:
        mime = (asset.mime_type or '').lower()
        if not (mime.startswith('audio/') or mime.startswith('video/')):
            raise serializers.ValidationError(f'{field_name} must be an audio or video asset.')
    if not asset.file:
        raise serializers.ValidationError(f'{field_name} has no file attached.')
    try:
        asset.file.path
    except NotImplementedError as exc:
        raise serializers.ValidationError(f'{field_name} must be stored locally.') from exc
    return asset


class VoiceCloneJobSerializer(serializers.ModelSerializer):
    created_by_detail = UserSerializer(source='created_by', read_only=True)
    reference_detail = MediaAssetSerializer(source='reference_asset', read_only=True)
    source_detail = MediaAssetSerializer(source='source_asset', read_only=True)
    output_url = serializers.SerializerMethodField()

    class Meta:
        model = VoiceCloneJob
        fields = [
            'id', 'title', 'mode', 'provider',
            'reference_asset', 'reference_detail',
            'source_asset', 'source_detail',
            'text', 'language', 'status', 'output_file', 'output_url',
            'created_by', 'created_by_detail',
            'created_at', 'updated_at', 'error_message',
        ]
        read_only_fields = [
            'id', 'status', 'output_file', 'created_by',
            'created_at', 'updated_at', 'error_message',
        ]

    def get_output_url(self, obj):
        if not obj.output_file:
            return None
        request = self.context.get('request')
        return request.build_absolute_uri(obj.output_file.url) if request else obj.output_file.url


class VoiceCloneJobCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = VoiceCloneJob
        fields = ['title', 'mode', 'provider', 'reference_asset', 'source_asset', 'text', 'language']
        extra_kwargs = {
            'title': {'required': False},
            'mode': {'required': False},
            'provider': {'required': False},
            'source_asset': {'required': False},
            'text': {'required': False, 'allow_blank': True},
            'language': {'required': False, 'allow_blank': True},
        }

    def validate_reference_asset(self, asset):
        return _validate_audio(asset, 'Reference voice')

    def validate(self, attrs):
        mode = attrs.get('mode', VoiceCloneJob.MODE_TTS)
        if mode == VoiceCloneJob.MODE_TTS:
            if not (attrs.get('text') or '').strip():
                raise serializers.ValidationError({'text': 'Text is required for text-to-speech mode.'})
        else:
            source = attrs.get('source_asset')
            if not source:
                raise serializers.ValidationError({'source_asset': 'A source audio is required for convert mode.'})
            _validate_audio(source, 'Source audio')
        return attrs

    def create(self, validated_data):
        validated_data['created_by'] = self.context['request'].user
        validated_data['status'] = VoiceCloneJob.STATUS_PENDING
        if not validated_data.get('title'):
            mode = validated_data.get('mode', VoiceCloneJob.MODE_TTS)
            validated_data['title'] = 'Voice clone (TTS)' if mode == VoiceCloneJob.MODE_TTS else 'Voice clone (convert)'
        return super().create(validated_data)
