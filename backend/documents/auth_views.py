import re
from django.contrib.auth import authenticate
from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import status
from rest_framework.authtoken.models import Token
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

EMAIL_REGEX = re.compile(r"^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$")


@api_view(["POST"])
@permission_classes([AllowAny])
def signup_view(request):
    full_name = (request.data.get("full_name") or "").strip()
    username = (request.data.get("username") or "").strip().lower()
    email = (request.data.get("email") or "").strip().lower()
    password = request.data.get("password") or ""
    confirm_password = request.data.get("confirm_password") or ""

    errors = {}

    if not full_name or len(full_name) < 2:
        errors["full_name"] = "Full name must be at least 2 characters."

    if not username or len(username) < 3:
        errors["username"] = "Username must be at least 3 characters."
    elif not re.match(r"^[a-z0-9_]+$", username):
        errors["username"] = "Use only lowercase letters, numbers, or underscores."
    elif User.objects.filter(username=username).exists():
        errors["username"] = "This username is already registered."

    if not email or not EMAIL_REGEX.match(email):
        errors["email"] = "Enter a valid email address."
    elif User.objects.filter(email=email).exists():
        errors["email"] = "An account with this email already exists."

    if password != confirm_password:
        errors["confirm_password"] = "Passwords do not match."

    if not errors.get("password"):
        try:
            validate_password(password)
        except DjangoValidationError as exc:
            errors["password"] = " ".join(exc.messages)

    if errors:
        return Response(
            {"error": "Validation failed.", "field_errors": errors},
            status=status.HTTP_400_BAD_REQUEST,
        )

    parts = full_name.split(" ", 1)
    user = User.objects.create_user(
        username=username,
        email=email,
        password=password,
        first_name=parts[0],
        last_name=parts[1] if len(parts) > 1 else "",
    )
    token, _ = Token.objects.get_or_create(user=user)

    return Response(
        {
            "token": token.key,
            "user": {
                "id": user.id,
                "username": user.username,
                "email": user.email,
                "full_name": f"{user.first_name} {user.last_name}".strip() or user.username,
            },
        },
        status=status.HTTP_201_CREATED,
    )


@api_view(["POST"])
@permission_classes([AllowAny])
def login_view(request):
    identifier = (request.data.get("username") or request.data.get("email") or "").strip().lower()
    password = request.data.get("password") or ""

    if not identifier or not password:
        return Response(
            {"error": "Username/email and password are required."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    username = identifier
    if "@" in identifier:
        matched_user = User.objects.filter(email=identifier).first()
        if matched_user:
            username = matched_user.username

    user = authenticate(username=username, password=password)
    if not user:
        return Response(
            {"error": "Invalid credentials. Please verify your username/email and password."},
            status=status.HTTP_401_UNAUTHORIZED,
        )

    if not user.is_active:
        return Response(
            {"error": "This account is inactive."},
            status=status.HTTP_403_FORBIDDEN,
        )

    token, _ = Token.objects.get_or_create(user=user)
    return Response(
        {
            "token": token.key,
            "user": {
                "id": user.id,
                "username": user.username,
                "email": user.email,
                "full_name": f"{user.first_name} {user.last_name}".strip() or user.username,
            },
        }
    )


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def logout_view(request):
    if hasattr(request.user, "auth_token"):
        request.user.auth_token.delete()
    return Response({"status": "logged_out"})


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def me_view(request):
    user = request.user
    return Response(
        {
            "id": user.id,
            "username": user.username,
            "email": user.email,
            "full_name": f"{user.first_name} {user.last_name}".strip() or user.username,
        }
    )