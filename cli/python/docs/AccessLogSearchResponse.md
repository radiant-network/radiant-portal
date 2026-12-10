# AccessLogSearchResponse


## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**count** | **int** |  | 
**list** | [**List[AccessLogOperation]**](AccessLogOperation.md) |  | 

## Example

```python
from radiant_python.models.access_log_search_response import AccessLogSearchResponse

# TODO update the JSON string below
json = "{}"
# create an instance of AccessLogSearchResponse from a JSON string
access_log_search_response_instance = AccessLogSearchResponse.from_json(json)
# print the JSON string representation of the object
print(AccessLogSearchResponse.to_json())

# convert the object into a dict
access_log_search_response_dict = access_log_search_response_instance.to_dict()
# create an instance of AccessLogSearchResponse from a dict
access_log_search_response_from_dict = AccessLogSearchResponse.from_dict(access_log_search_response_dict)
```
[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


