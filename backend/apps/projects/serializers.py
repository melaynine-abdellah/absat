from rest_framework import serializers
from apps.users.serializers import UserSerializer
from apps.media_assets.serializers import MediaAssetSerializer
from apps.design_templates.serializers import DesignTemplateSerializer
from .models import Project


class ProjectSerializer(serializers.ModelSerializer):
    owner_detail = UserSerializer(source='owner', read_only=True)
    template_detail = DesignTemplateSerializer(source='template', read_only=True)
    media_assets_detail = MediaAssetSerializer(source='media_assets', many=True, read_only=True)

    class Meta:
        model = Project
        fields = [
            'id', 'title', 'description', 'content_type', 'status',
            'template', 'template_detail',
            'media_assets', 'media_assets_detail',
            'owner', 'owner_detail',
            'project_data',
            'created_at', 'updated_at', 'published_at', 'notes',
        ]
        read_only_fields = ['id', 'owner', 'created_at', 'updated_at']


class ProjectCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Project
        fields = [
            'title', 'description', 'content_type', 'status',
            'template', 'media_assets', 'project_data', 'notes',
        ]
        extra_kwargs = {
            'template': {'required': False, 'allow_null': True},
            'media_assets': {'required': False},
            'project_data': {'required': False},
        }

    def create(self, validated_data):
        validated_data['owner'] = self.context['request'].user
        return super().create(validated_data)


class ProjectUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Project
        fields = [
            'title', 'description', 'content_type', 'status',
            'template', 'media_assets', 'project_data', 'published_at', 'notes',
        ]
        extra_kwargs = {field: {'required': False} for field in fields}
