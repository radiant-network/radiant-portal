# AccessLogOperation

The changes written in one transaction, such as one API request or one command run. With a criterion, it holds only the matching changes.

## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**actor** | [**AccessLogActor**](AccessLogActor.md) |  | 
**changed_at** | **str** |  | 
**changes** | [**List[AccessLogChange]**](AccessLogChange.md) |  | 
**request_id** | **str** |  | [optional] 
**transaction_id** | **int** |  | 

## Example

```python
from radiant_python.models.access_log_operation import AccessLogOperation

# TODO update the JSON string below
json = "{}"
# create an instance of AccessLogOperation from a JSON string
access_log_operation_instance = AccessLogOperation.from_json(json)
# print the JSON string representation of the object
print(AccessLogOperation.to_json())

# convert the object into a dict
access_log_operation_dict = access_log_operation_instance.to_dict()
# create an instance of AccessLogOperation from a dict
access_log_operation_from_dict = AccessLogOperation.from_dict(access_log_operation_dict)
```
[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


