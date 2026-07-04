from django.urls import path
from .views import DesignTemplateListView, DesignTemplateDetailView, TemplateUseView, TemplatePublishView, TemplateApproveView, TemplateShowcaseView

urlpatterns = [
    path('', DesignTemplateListView.as_view(), name='template_list'),
    path('showcase/', TemplateShowcaseView.as_view(), name='template_showcase'),
    path('<int:pk>/', DesignTemplateDetailView.as_view(), name='template_detail'),
    path('<int:pk>/use/', TemplateUseView.as_view(), name='template_use'),
    path('<int:pk>/publish/', TemplatePublishView.as_view(), name='template_publish'),
    path('<int:pk>/approve/', TemplateApproveView.as_view(), {'action': 'approve'}, name='template_approve'),
    path('<int:pk>/reject/',  TemplateApproveView.as_view(), {'action': 'reject'},  name='template_reject'),
]
