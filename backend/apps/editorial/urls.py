from django.urls import path
from .views import EditorialModelsView, EditorialSuggestView, EditorialChatView, EditorialCompareView

urlpatterns = [
    path('models/',  EditorialModelsView.as_view(),  name='editorial_models'),
    path('suggest/', EditorialSuggestView.as_view(),  name='editorial_suggest'),
    path('chat/',    EditorialChatView.as_view(),     name='editorial_chat'),
    path('compare/', EditorialCompareView.as_view(),  name='editorial_compare'),
]
