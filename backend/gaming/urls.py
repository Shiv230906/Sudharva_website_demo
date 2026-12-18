from django.urls import path
from .views import (
    DashboardOverviewView,
    LeaderboardView,
    ContributionInitiateView,
    PaymentWebhookView,
    AchievementsView,
)

urlpatterns = [
    path('dashboard/', DashboardOverviewView.as_view(), name='dashboard-overview'),
    path('leaderboard/', LeaderboardView.as_view(), name='leaderboard'),
    path('achievements/', AchievementsView.as_view(), name='achievements'),
    path('contributions/create/', ContributionInitiateView.as_view(), name='contribution-create'),
    path('contributions/initiate/', ContributionInitiateView.as_view(), name='contribution-initiate'),
    path('payments/webhook/', PaymentWebhookView.as_view(), name='payment-webhook'),
]
