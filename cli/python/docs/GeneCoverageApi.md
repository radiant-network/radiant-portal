# radiant_python.GeneCoverageApi

All URIs are relative to *http://localhost*

Method | HTTP request | Description
------------- | ------------- | -------------
[**list_gene_coverage**](GeneCoverageApi.md#list_gene_coverage) | **POST** /{tenant}/cases/{case_id}/{seq_id}/gene_coverage/list | List the gene coverage of a sample
[**list_gene_coverage_panels**](GeneCoverageApi.md#list_gene_coverage_panels) | **GET** /{tenant}/cases/{case_id}/{seq_id}/gene_coverage/panels | List the gene panels of the tenant with their genes in a sample
[**summarize_gene_coverage**](GeneCoverageApi.md#summarize_gene_coverage) | **POST** /{tenant}/cases/{case_id}/{seq_id}/gene_coverage/summary | Summarize the gene coverage of a sample


# **list_gene_coverage**
> GeneCoverageSearchResponse list_gene_coverage(tenant, case_id, seq_id, gene_coverage_list_body)

List the gene coverage of a sample

Returns one page of the genes of a sequencing of the case, with their coverage and status, and the
total of the filtered genes. The limit is 200 at most.

`criteria` gives the depth and the completeness (% of bases at that depth or above) a gene must reach.

`search_criteria`, combined with AND: `gene` (`starts_with`, or `in` for exact symbols or Ensembl
IDs, case ignored in both), `tenant_gene_panel` (`in`, panel codes) and `status` (`in`). A gene without a
symbol goes by its Ensembl ID.

`sort` fields: `gene`, `chromosome`, `size`, `average_coverage`, `status` and `coverage_5x` to
`coverage_1000x`. `status` in `desc` order gives the worst first, then the lowest coverage at the applied
depth: it is the default sort.

A sample without coverage gives an empty list.

### Example

* Bearer (JWT) Authentication (bearerauth):

```python
import radiant_python
from radiant_python.models.gene_coverage_list_body import GeneCoverageListBody
from radiant_python.models.gene_coverage_search_response import GeneCoverageSearchResponse
from radiant_python.rest import ApiException
from pprint import pprint

# Defining the host is optional and defaults to http://localhost
# See configuration.py for a list of all supported configuration parameters.
configuration = radiant_python.Configuration(
    host = "http://localhost"
)

# The client must configure the authentication and authorization parameters
# in accordance with the API server security policy.
# Examples for each auth method are provided below, use the example that
# satisfies your auth use case.

# Configure Bearer authorization (JWT): bearerauth
configuration = radiant_python.Configuration(
    access_token = os.environ["BEARER_TOKEN"]
)

# Enter a context with an instance of the API client
with radiant_python.ApiClient(configuration) as api_client:
    # Create an instance of the API class
    api_instance = radiant_python.GeneCoverageApi(api_client)
    tenant = 'tenant_example' # str | Tenant code
    case_id = 56 # int | Case ID
    seq_id = 56 # int | Sequence ID
    gene_coverage_list_body = radiant_python.GeneCoverageListBody() # GeneCoverageListBody | List body

    try:
        # List the gene coverage of a sample
        api_response = api_instance.list_gene_coverage(tenant, case_id, seq_id, gene_coverage_list_body)
        print("The response of GeneCoverageApi->list_gene_coverage:\n")
        pprint(api_response)
    except Exception as e:
        print("Exception when calling GeneCoverageApi->list_gene_coverage: %s\n" % e)
```



### Parameters


Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenant** | **str**| Tenant code | 
 **case_id** | **int**| Case ID | 
 **seq_id** | **int**| Sequence ID | 
 **gene_coverage_list_body** | [**GeneCoverageListBody**](GeneCoverageListBody.md)| List body | 

### Return type

[**GeneCoverageSearchResponse**](GeneCoverageSearchResponse.md)

### Authorization

[bearerauth](../README.md#bearerauth)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: application/json

### HTTP response details

| Status code | Description | Response headers |
|-------------|-------------|------------------|
**200** | OK |  -  |
**400** | Bad Request |  -  |
**401** | Unauthorized |  -  |
**403** | Forbidden |  -  |
**404** | Not Found |  -  |
**500** | Internal Server Error |  * X-Correlation-ID - Unique id correlating this error with the server-side log entry <br>  |

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **list_gene_coverage_panels**
> List[GeneCoveragePanel] list_gene_coverage_panels(tenant, case_id, seq_id)

List the gene panels of the tenant with their genes in a sample

Returns every gene panel of the tenant, ordered by code, with its number of genes and how many of them
are in the coverage of the sample. The label is in the request language (`Accept-Language`).

### Example

* Bearer (JWT) Authentication (bearerauth):

```python
import radiant_python
from radiant_python.models.gene_coverage_panel import GeneCoveragePanel
from radiant_python.rest import ApiException
from pprint import pprint

# Defining the host is optional and defaults to http://localhost
# See configuration.py for a list of all supported configuration parameters.
configuration = radiant_python.Configuration(
    host = "http://localhost"
)

# The client must configure the authentication and authorization parameters
# in accordance with the API server security policy.
# Examples for each auth method are provided below, use the example that
# satisfies your auth use case.

# Configure Bearer authorization (JWT): bearerauth
configuration = radiant_python.Configuration(
    access_token = os.environ["BEARER_TOKEN"]
)

# Enter a context with an instance of the API client
with radiant_python.ApiClient(configuration) as api_client:
    # Create an instance of the API class
    api_instance = radiant_python.GeneCoverageApi(api_client)
    tenant = 'tenant_example' # str | Tenant code
    case_id = 56 # int | Case ID
    seq_id = 56 # int | Sequence ID

    try:
        # List the gene panels of the tenant with their genes in a sample
        api_response = api_instance.list_gene_coverage_panels(tenant, case_id, seq_id)
        print("The response of GeneCoverageApi->list_gene_coverage_panels:\n")
        pprint(api_response)
    except Exception as e:
        print("Exception when calling GeneCoverageApi->list_gene_coverage_panels: %s\n" % e)
```



### Parameters


Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenant** | **str**| Tenant code | 
 **case_id** | **int**| Case ID | 
 **seq_id** | **int**| Sequence ID | 

### Return type

[**List[GeneCoveragePanel]**](GeneCoveragePanel.md)

### Authorization

[bearerauth](../README.md#bearerauth)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: application/json

### HTTP response details

| Status code | Description | Response headers |
|-------------|-------------|------------------|
**200** | OK |  -  |
**401** | Unauthorized |  -  |
**403** | Forbidden |  -  |
**404** | Not Found |  -  |
**500** | Internal Server Error |  * X-Correlation-ID - Unique id correlating this error with the server-side log entry <br>  |

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **summarize_gene_coverage**
> GeneCoverageSummary summarize_gene_coverage(tenant, case_id, seq_id, gene_coverage_summary_body)

Summarize the gene coverage of a sample

Returns the number of genes by status, the mean depth weighted by the gene sizes, and the rule behind
the statuses. It takes the criteria and the search criteria of the list, but ignores the status filter.

### Example

* Bearer (JWT) Authentication (bearerauth):

```python
import radiant_python
from radiant_python.models.gene_coverage_summary import GeneCoverageSummary
from radiant_python.models.gene_coverage_summary_body import GeneCoverageSummaryBody
from radiant_python.rest import ApiException
from pprint import pprint

# Defining the host is optional and defaults to http://localhost
# See configuration.py for a list of all supported configuration parameters.
configuration = radiant_python.Configuration(
    host = "http://localhost"
)

# The client must configure the authentication and authorization parameters
# in accordance with the API server security policy.
# Examples for each auth method are provided below, use the example that
# satisfies your auth use case.

# Configure Bearer authorization (JWT): bearerauth
configuration = radiant_python.Configuration(
    access_token = os.environ["BEARER_TOKEN"]
)

# Enter a context with an instance of the API client
with radiant_python.ApiClient(configuration) as api_client:
    # Create an instance of the API class
    api_instance = radiant_python.GeneCoverageApi(api_client)
    tenant = 'tenant_example' # str | Tenant code
    case_id = 56 # int | Case ID
    seq_id = 56 # int | Sequence ID
    gene_coverage_summary_body = radiant_python.GeneCoverageSummaryBody() # GeneCoverageSummaryBody | Summary body

    try:
        # Summarize the gene coverage of a sample
        api_response = api_instance.summarize_gene_coverage(tenant, case_id, seq_id, gene_coverage_summary_body)
        print("The response of GeneCoverageApi->summarize_gene_coverage:\n")
        pprint(api_response)
    except Exception as e:
        print("Exception when calling GeneCoverageApi->summarize_gene_coverage: %s\n" % e)
```



### Parameters


Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenant** | **str**| Tenant code | 
 **case_id** | **int**| Case ID | 
 **seq_id** | **int**| Sequence ID | 
 **gene_coverage_summary_body** | [**GeneCoverageSummaryBody**](GeneCoverageSummaryBody.md)| Summary body | 

### Return type

[**GeneCoverageSummary**](GeneCoverageSummary.md)

### Authorization

[bearerauth](../README.md#bearerauth)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: application/json

### HTTP response details

| Status code | Description | Response headers |
|-------------|-------------|------------------|
**200** | OK |  -  |
**400** | Bad Request |  -  |
**401** | Unauthorized |  -  |
**403** | Forbidden |  -  |
**404** | Not Found |  -  |
**500** | Internal Server Error |  * X-Correlation-ID - Unique id correlating this error with the server-side log entry <br>  |

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

