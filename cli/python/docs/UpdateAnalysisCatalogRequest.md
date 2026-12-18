# UpdateAnalysisCatalogRequest

Payload to edit an analysis of the tenant's catalog

## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**case_type_code** | **str** |  | 
**diagnosis_lab_codes** | **List[str]** |  | 
**name_en** | **str** |  | 
**name_fr** | **str** |  | 
**phenotype_ids** | **List[str]** |  | [optional] 
**primary_condition** | **str** |  | [optional] 
**priority_code** | **str** |  | [optional] 

## Example

```python
from radiant_python.models.update_analysis_catalog_request import UpdateAnalysisCatalogRequest

# TODO update the JSON string below
json = "{}"
# create an instance of UpdateAnalysisCatalogRequest from a JSON string
update_analysis_catalog_request_instance = UpdateAnalysisCatalogRequest.from_json(json)
# print the JSON string representation of the object
print(UpdateAnalysisCatalogRequest.to_json())

# convert the object into a dict
update_analysis_catalog_request_dict = update_analysis_catalog_request_instance.to_dict()
# create an instance of UpdateAnalysisCatalogRequest from a dict
update_analysis_catalog_request_from_dict = UpdateAnalysisCatalogRequest.from_dict(update_analysis_catalog_request_dict)
```
[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


