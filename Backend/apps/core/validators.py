"""Validators shared by every module."""
from django.core.exceptions import ValidationError
from django.core.validators import validate_image_file_extension
from PIL import Image

MAX_IMAGE_SIZE = 5 * 1024 * 1024  # 5 MB (Nginx accepts up to 10 MB per request)


def validate_image(image, field: str = "image") -> None:
    """Size limit, image extension and real image content.

    The model's ImageField does not check any of this (only the form field does),
    so services must do it explicitly. Errors are reported under `field`.
    Used by sites (construction site images) and accounts (profile photos).
    """
    if not image:
        return
    if image.size > MAX_IMAGE_SIZE:
        raise ValidationError({field: "The image cannot be larger than 5 MB."})
    try:
        validate_image_file_extension(image)
    except ValidationError as error:
        raise ValidationError({field: error.messages})
    try:
        image.seek(0)
        Image.open(image).verify()  # rejects files renamed to .jpg/.png that are not images
    except Exception:
        raise ValidationError({field: "The file is not a valid image."})
    finally:
        image.seek(0)  # verify() leaves the file at the end: rewind it so it can be saved
