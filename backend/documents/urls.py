from django.urls import path
from . import views
from .auth_views import login_view, logout_view, me_view, signup_view

urlpatterns = [
    path("health/", views.health_check, name="health-check"),
    path("schemas/", views.schemas_view, name="schemas"),
    path("comparisons/upload/", views.upload_comparison, name="upload-comparison"),
    path("comparisons/", views.list_comparisons, name="list-comparisons"),
    path("comparisons/<uuid:comp_id>/", views.comparison_detail, name="comparison-detail"),
    path("comparisons/<uuid:comp_id>/extract/", views.extract_comparison, name="extract-comparison"),
    path("comparisons/<uuid:comp_id>/validate/", views.validate_comparison, name="validate-comparison"),
    path("comparisons/<uuid:comp_id>/compare/", views.compare_comparison, name="compare-comparison"),
    path("comparisons/<uuid:comp_id>/results/", views.comparison_results, name="comparison-results"),
    path("comparisons/<uuid:comp_id>/review/", views.review_comparison, name="review-comparison"),
    path("comparisons/<uuid:comp_id>/audit/", views.comparison_audit, name="comparison-audit"),
    path("comparisons/<uuid:comp_id>/report/", views.download_report, name="download-report"),
    path("comparisons/<uuid:comp_id>/files/<str:side>/", views.serve_private_document, name="serve-private-document"),
    path("audit/", views.global_audit, name="global-audit"),
    path("analytics/", views.analytics_view, name="analytics"),
    path("samples/", views.list_samples, name="list-samples"),
    path("samples/load/", views.load_sample_pair, name="load-sample-pair"),
    # Authentication Endpoints
    path("auth/signup/", signup_view, name="auth-signup"),
    path("auth/login/", login_view, name="auth-login"),
    path("auth/logout/", logout_view, name="auth-logout"),
    path("auth/me/", me_view, name="auth-me"),
]