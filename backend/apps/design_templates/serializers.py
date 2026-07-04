from rest_framework import serializers
from apps.users.serializers import UserSerializer
from .models import DesignTemplate


class DesignTemplateSerializer(serializers.ModelSerializer):
    created_by_detail  = UserSerializer(source='created_by',  read_only=True)
    approved_by_detail = UserSerializer(source='approved_by', read_only=True)
    tags_list = serializers.SerializerMethodField()

    class Meta:
        model = DesignTemplate
        fields = [
            'id', 'title', 'description', 'template_type', 'status',
            'thumbnail', 'template_data', 'editable_layers', 'tags', 'tags_list',
            'review_note',
            'usage_count', 'created_by', 'created_by_detail',
            'approved_by', 'approved_by_detail', 'approved_at',
            'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'usage_count', 'created_by', 'approved_by', 'approved_at', 'created_at', 'updated_at']

    def get_tags_list(self, obj):
        if not obj.tags:
            return []
        return [tag.strip() for tag in obj.tags.split(',') if tag.strip()]


class DesignTemplateCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = DesignTemplate
        fields = [
            'title', 'description', 'template_type', 'status',
            'thumbnail', 'template_data', 'tags',
        ]

    def create(self, validated_data):
        validated_data['created_by'] = self.context['request'].user
        return super().create(validated_data)


class DesignTemplateUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = DesignTemplate
        fields = [
            'title', 'description', 'template_type', 'status',
            'thumbnail', 'template_data', 'editable_layers', 'tags', 'review_note',
        ]
        extra_kwargs = {field: {'required': False} for field in fields}


class DesignTemplatePublishSerializer(serializers.Serializer):
    editable_layers = serializers.JSONField(
        help_text='Dict mapping layer id to permission flags (text, image, color, etc.)',
    )


# Fallbacks so any published template (even ones not seeded by us) renders a
# sensible card on the public landing-page marquee.
_DEFAULT_ACCENT = {
    'news_image':  '#2D8FC4',
    'social_post': '#10B981',
    'video':       '#06B6D4',
}
_DEFAULT_VARIANT = {
    'news_image':  'headline',
    'social_post': 'social',
    'video':       'video',
}


class TemplateShowcaseSerializer(serializers.ModelSerializer):
    """Lightweight, public-safe view of a published template for the landing marquee."""
    accent = serializers.SerializerMethodField()
    variant = serializers.SerializerMethodField()

    class Meta:
        model = DesignTemplate
        fields = ['id', 'title', 'template_type', 'thumbnail', 'usage_count', 'accent', 'variant']

    def _data(self, obj):
        return obj.template_data if isinstance(obj.template_data, dict) else {}

    def get_accent(self, obj):
        return self._data(obj).get('accent') or _DEFAULT_ACCENT.get(obj.template_type, '#2D8FC4')

    def get_variant(self, obj):
        return self._data(obj).get('variant') or _DEFAULT_VARIANT.get(obj.template_type, 'headline')
