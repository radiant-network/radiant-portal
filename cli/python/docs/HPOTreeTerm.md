# HPOTreeTerm


## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**id** | **str** |  | 
**name** | **str** |  | 
**parents** | **List[str]** |  | 

## Example

```python
from radiant_python.models.hpo_tree_term import HPOTreeTerm

# TODO update the JSON string below
json = "{}"
# create an instance of HPOTreeTerm from a JSON string
hpo_tree_term_instance = HPOTreeTerm.from_json(json)
# print the JSON string representation of the object
print(HPOTreeTerm.to_json())

# convert the object into a dict
hpo_tree_term_dict = hpo_tree_term_instance.to_dict()
# create an instance of HPOTreeTerm from a dict
hpo_tree_term_from_dict = HPOTreeTerm.from_dict(hpo_tree_term_dict)
```
[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


