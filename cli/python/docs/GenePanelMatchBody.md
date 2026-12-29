# GenePanelMatchBody

Entries to look up: symbols or Ensembl gene IDs.

## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**inputs** | **List[str]** |  | 

## Example

```python
from radiant_python.models.gene_panel_match_body import GenePanelMatchBody

# TODO update the JSON string below
json = "{}"
# create an instance of GenePanelMatchBody from a JSON string
gene_panel_match_body_instance = GenePanelMatchBody.from_json(json)
# print the JSON string representation of the object
print(GenePanelMatchBody.to_json())

# convert the object into a dict
gene_panel_match_body_dict = gene_panel_match_body_instance.to_dict()
# create an instance of GenePanelMatchBody from a dict
gene_panel_match_body_from_dict = GenePanelMatchBody.from_dict(gene_panel_match_body_dict)
```
[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


