# AccessLogPerson

A person named in the access log.

## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**email** | **str** |  | [optional] 
**first_name** | **str** |  | [optional] 
**last_name** | **str** |  | [optional] 
**user_id** | **str** |  | 

## Example

```python
from radiant_python.models.access_log_person import AccessLogPerson

# TODO update the JSON string below
json = "{}"
# create an instance of AccessLogPerson from a JSON string
access_log_person_instance = AccessLogPerson.from_json(json)
# print the JSON string representation of the object
print(AccessLogPerson.to_json())

# convert the object into a dict
access_log_person_dict = access_log_person_instance.to_dict()
# create an instance of AccessLogPerson from a dict
access_log_person_from_dict = AccessLogPerson.from_dict(access_log_person_dict)
```
[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


