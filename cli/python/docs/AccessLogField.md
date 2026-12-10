# AccessLogField

A field of a change: both values for an update, the new value for an insert or a snapshot, the old value for a delete.

## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**name** | **str** |  | 
**new_value** | **object** |  | [optional] 
**old_value** | **object** |  | [optional] 

## Example

```python
from radiant_python.models.access_log_field import AccessLogField

# TODO update the JSON string below
json = "{}"
# create an instance of AccessLogField from a JSON string
access_log_field_instance = AccessLogField.from_json(json)
# print the JSON string representation of the object
print(AccessLogField.to_json())

# convert the object into a dict
access_log_field_dict = access_log_field_instance.to_dict()
# create an instance of AccessLogField from a dict
access_log_field_from_dict = AccessLogField.from_dict(access_log_field_dict)
```
[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


