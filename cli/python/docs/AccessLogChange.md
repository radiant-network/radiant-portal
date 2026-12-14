# AccessLogChange

One changed row of an operation. An update lists only the fields whose value changed.

## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**action_code** | **str** |  | [optional] 
**change_type** | [**AccessLogChangeType**](AccessLogChangeType.md) |  | 
**fields** | [**List[AccessLogField]**](AccessLogField.md) |  | 
**member** | [**AccessLogPerson**](AccessLogPerson.md) |  | [optional] 
**operation** | **str** |  | 
**org_code** | **str** |  | [optional] 
**role_code** | **str** |  | [optional] 
**table_name** | **str** |  | 

## Example

```python
from radiant_python.models.access_log_change import AccessLogChange

# TODO update the JSON string below
json = "{}"
# create an instance of AccessLogChange from a JSON string
access_log_change_instance = AccessLogChange.from_json(json)
# print the JSON string representation of the object
print(AccessLogChange.to_json())

# convert the object into a dict
access_log_change_dict = access_log_change_instance.to_dict()
# create an instance of AccessLogChange from a dict
access_log_change_from_dict = AccessLogChange.from_dict(access_log_change_dict)
```
[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


