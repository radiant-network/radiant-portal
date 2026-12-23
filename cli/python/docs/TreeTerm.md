# TreeTerm


## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**id** | **str** |  | 
**name** | **str** |  | 
**parents** | **List[str]** |  | 

## Example

```python
from radiant_python.models.tree_term import TreeTerm

# TODO update the JSON string below
json = "{}"
# create an instance of TreeTerm from a JSON string
tree_term_instance = TreeTerm.from_json(json)
# print the JSON string representation of the object
print(TreeTerm.to_json())

# convert the object into a dict
tree_term_dict = tree_term_instance.to_dict()
# create an instance of TreeTerm from a dict
tree_term_from_dict = TreeTerm.from_dict(tree_term_dict)
```
[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


