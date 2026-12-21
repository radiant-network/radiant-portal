# CreateAnalysisCatalogRequest

Payload to create an analysis in the tenant's catalog

## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**case_type_code** | **str** |  | 
**code** | **str** |  | 
**diagnosis_lab_codes** | **List[str]** |  | 
**name_en** | **str** |  | 
**name_fr** | **str** |  | 
**phenotype_ids** | **List[str]** |  | [optional] 
**primary_condition** | **str** |  | [optional] 
**priority_code** | **str** |  | [optional] 

## Example

```python
from radiant_python.models.create_analysis_catalog_request import CreateAnalysisCatalogRequest

# TODO update the JSON string below
json = "{}"
# create an instance of CreateAnalysisCatalogRequest from a JSON string
create_analysis_catalog_request_instance = CreateAnalysisCatalogRequest.from_json(json)
# print the JSON string representation of the object
print(CreateAnalysisCatalogRequest.to_json())

# convert the object into a dict
create_analysis_catalog_request_dict = create_analysis_catalog_request_instance.to_dict()
# create an instance of CreateAnalysisCatalogRequest from a dict
create_analysis_catalog_request_from_dict = CreateAnalysisCatalogRequest.from_dict(create_analysis_catalog_request_dict)
```
[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


