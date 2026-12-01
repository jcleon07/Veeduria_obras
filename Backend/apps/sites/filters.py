"""django-filter FilterSets for the sites list endpoints.

Query params:  ?locality=3&status=IN_PROGRESS&type=ROAD&contractor=1&responsible_entity=2
Text search (?search=) and ordering (?ordering=) are handled by the view.
"""
import django_filters

from .models import ConstructionSite, RoadClosure


class SiteFilter(django_filters.FilterSet):
    class Meta:
        model = ConstructionSite
        fields = ["locality", "status", "type", "contractor", "responsible_entity"]


class RoadClosureFilter(django_filters.FilterSet):
    locality = django_filters.NumberFilter(field_name="construction_site__locality")

    class Meta:
        model = RoadClosure
        fields = ["locality"]
