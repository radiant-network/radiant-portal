# AccessLogActor

Who made an operation. `value` is the raw actor, as the `actor` criterion takes it. `kind` is `user` (an API caller, with `person`), `cmd` (a toolbox command), `db` (a direct database change) or `migration`.

## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**kind** | **str** |  | 
**person** | [**AccessLogPerson**](AccessLogPerson.md) |  | [optional] 
**value** | **str** |  | 

## Example

```python
from radiant_python.models.access_log_actor import AccessLogActor

# TODO update the JSON string below
json = "{}"
# create an instance of AccessLogActor from a JSON string
access_log_actor_instance = AccessLogActor.from_json(json)
# print the JSON string representation of the object
print(AccessLogActor.to_json())

# convert the object into a dict
access_log_actor_dict = access_log_actor_instance.to_dict()
# create an instance of AccessLogActor from a dict
access_log_actor_from_dict = AccessLogActor.from_dict(access_log_actor_dict)
```
[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


