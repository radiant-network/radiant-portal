# AnalysisCatalogResult

Analysis of the tenant's catalog, with the values a case of it gets by default

## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**case_type_code** | **str** |  | [optional] 
**code** | **str** |  | 
**description** | **str** |  | [optional] 
**diagnosis_labs** | [**List[ValueSetItem]**](ValueSetItem.md) |  | 
**name_en** | **str** |  | 
**name_fr** | **str** |  | [optional] 
**panel** | [**ValueSetItem**](ValueSetItem.md) |  | [optional] 
**phenotypes** | [**List[Term]**](Term.md) |  | 
**primary_condition** | [**Term**](Term.md) |  | [optional] 
**priority_code** | **str** |  | 

## Example

```python
from radiant_python.models.analysis_catalog_result import AnalysisCatalogResult

# TODO update the JSON string below
json = "{}"
# create an instance of AnalysisCatalogResult from a JSON string
analysis_catalog_result_instance = AnalysisCatalogResult.from_json(json)
# print the JSON string representation of the object
print(AnalysisCatalogResult.to_json())

# convert the object into a dict
analysis_catalog_result_dict = analysis_catalog_result_instance.to_dict()
# create an instance of AnalysisCatalogResult from a dict
analysis_catalog_result_from_dict = AnalysisCatalogResult.from_dict(analysis_catalog_result_dict)
```
[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


