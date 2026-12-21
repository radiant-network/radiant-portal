# PatientLookup

A patient of the tenant, with the identity the case creation form confirms before reusing it

## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**date_of_birth** | **date** |  | [optional] 
**first_name** | **str** |  | [optional] 
**id** | **int** |  | 
**jhn** | **str** |  | [optional] 
**last_name** | **str** |  | [optional] 
**life_status_code** | **str** |  | 
**organization_code** | **str** |  | 
**sex_code** | **str** |  | 
**submitter_patient_id** | **str** |  | 

## Example

```python
from radiant_python.models.patient_lookup import PatientLookup

# TODO update the JSON string below
json = "{}"
# create an instance of PatientLookup from a JSON string
patient_lookup_instance = PatientLookup.from_json(json)
# print the JSON string representation of the object
print(PatientLookup.to_json())

# convert the object into a dict
patient_lookup_dict = patient_lookup_instance.to_dict()
# create an instance of PatientLookup from a dict
patient_lookup_from_dict = PatientLookup.from_dict(patient_lookup_dict)
```
[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


