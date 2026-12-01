from django.conf import settings
from django.db import models
from django.db.models import Q

class Rating(models.Model):                         #BR-01,BR-26
    citizen=models.ForeignKey(settings.AUTH_USER_MODEL,on_delete=models.CASCADE,related_name="ratings")
    construction_site=models.ForeignKey("sites.ConstructionSite",on_delete=models.CASCADE,related_name="ratings")
    score=models.PositiveSmallIntegerField()
    created_at=models.DateTimeField(auto_now_add=True)
    class Meta:
        db_table="rating"
        constraints=[models.CheckConstraint(condition=Q(score__gte=0,score__lte=5),name="rating_score_0_5")]
class Subscription(models.Model):                   #BR-04,BR-32
    citizen=models.ForeignKey(settings.AUTH_USER_MODEL,on_delete=models.CASCADE,related_name="subscriptions")
    construction_site=models.ForeignKey("sites.ConstructionSite",on_delete=models.CASCADE,related_name="subscriptions")
    created_at=models.DateTimeField(auto_now_add=True)
    is_active=models.BooleanField(default=True)
    class Meta:
        db_table="subscription"
        constraints=[models.UniqueConstraint(fields=["citizen","construction_site"],name="uq_subscription_citizen_site")]
class Comment(models.Model):                        #BR-02,BR-27,BR-28
    author=models.ForeignKey(settings.AUTH_USER_MODEL,on_delete=models.CASCADE,related_name="comments")
    construction_site=models.ForeignKey("sites.ConstructionSite",on_delete=models.CASCADE,related_name="comments")
    text=models.TextField()
    published_at=models.DateTimeField(auto_now_add=True)
    class Meta:
        db_table="comment"
        ordering=["-published_at"]                  #BR-31
class CommentReport(models.Model):                  #BR-03,BR-29,BR-30
    class Reason(models.TextChoices):
        OFFENSIVE="OFFENSIVE"; FALSE_INFORMATION="FALSE_INFORMATION"; SPAM="SPAM"; OTHER="OTHER"
    class Status(models.TextChoices):
        PENDING="PENDING"; RESOLVED="RESOLVED"
    comment=models.ForeignKey(Comment,on_delete=models.CASCADE,related_name="reports")
    reporter=models.ForeignKey(settings.AUTH_USER_MODEL,on_delete=models.CASCADE,related_name="comment_reports")
    resolved_by=models.ForeignKey(settings.AUTH_USER_MODEL,on_delete=models.SET_NULL,null=True,blank=True,related_name="resolved_reports")
    reason=models.CharField(max_length=20,choices=Reason.choices)
    details=models.TextField(blank=True,null=True)
    created_at=models.DateTimeField(auto_now_add=True)
    status=models.CharField(max_length=20,choices=Status.choices,default=Status.PENDING)
    resolved_at=models.DateTimeField(null=True,blank=True)
    class Meta:
        db_table="comment_report"
        constraints=[
            models.UniqueConstraint(fields=["comment","reporter"],name="uq_report_comment_reporter"),
            models.CheckConstraint(condition=Q(reason__in=["OFFENSIVE","FALSE_INFORMATION","SPAM","OTHER"]),name="report_reason_valid"),
            models.CheckConstraint(condition=Q(status__in=["PENDING","RESOLVED"]),name="report_status_valid"),
            models.CheckConstraint(condition=Q(status="PENDING",resolved_at__isnull=True) | Q(status="RESOLVED",resolved_at__isnull=False),name="report_resolved_at_consistent"),
        ]