"""Events published by the sites module (Observer pattern).

sites announces what happened without knowing who listens, so it never imports
other modules. A module that wants to react subscribes from its AppConfig.ready():

    from apps.sites.events import subscribe_to_progress
    subscribe_to_progress(notify_subscribers)   # receives the ProgressRecord
"""
import logging

logger = logging.getLogger(__name__)

_progress_listeners = []


def subscribe_to_progress(listener):
    """Register a function that receives each new ProgressRecord."""
    if listener not in _progress_listeners:
        _progress_listeners.append(listener)


def notify_progress_registered(record):
    """Called by services.register_progress() after the transaction commits.

    A listener that fails is logged and does not stop the others.
    """
    for listener in list(_progress_listeners):
        try:
            listener(record)
        except Exception:
            logger.exception("Progress listener %r failed for record %s", listener, record.pk)
