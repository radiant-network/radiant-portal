# radiant_python.GenePanelsApi

All URIs are relative to *http://localhost*

Method | HTTP request | Description
------------- | ------------- | -------------
[**create_gene_panel**](GenePanelsApi.md#create_gene_panel) | **POST** /{tenant}/gene_panels | Create a gene panel
[**delete_gene_panel**](GenePanelsApi.md#delete_gene_panel) | **DELETE** /{tenant}/gene_panels/{panel_id} | Delete a gene panel with its history
[**export_gene_panels**](GenePanelsApi.md#export_gene_panels) | **POST** /{tenant}/gene_panels/export | Export gene panels to Excel
[**get_gene_panel**](GenePanelsApi.md#get_gene_panel) | **GET** /{tenant}/gene_panels/{panel_id} | Get a gene panel with its version history
[**get_gene_panel_version_genes**](GenePanelsApi.md#get_gene_panel_version_genes) | **GET** /{tenant}/gene_panels/{panel_id}/versions/{version}/genes | List the genes of a version of a gene panel
[**get_gene_panels**](GenePanelsApi.md#get_gene_panels) | **GET** /{tenant}/gene_panels | List the tenant&#39;s gene panels for the filters
[**list_gene_panel_hgnc_changes**](GenePanelsApi.md#list_gene_panel_hgnc_changes) | **GET** /{tenant}/gene_panels/hgnc_changes | List the genes of the current versions whose HGNC name changed
[**list_gene_panels**](GenePanelsApi.md#list_gene_panels) | **GET** /{tenant}/gene_panels/list | List the gene panels of the tenant with their current version
[**match_gene_panel_genes**](GenePanelsApi.md#match_gene_panel_genes) | **POST** /{tenant}/gene_panels/match | Find the genes that a list names
[**publish_gene_panel_version**](GenePanelsApi.md#publish_gene_panel_version) | **POST** /{tenant}/gene_panels/{panel_id}/versions | Publish a new version of a gene panel
[**put_gene_panels**](GenePanelsApi.md#put_gene_panels) | **PUT** /{tenant}/gene_panels | Upload the genes of the tenant&#39;s gene panels
[**update_gene_panel**](GenePanelsApi.md#update_gene_panel) | **PUT** /{tenant}/gene_panels/{panel_id} | Edit the label and the description of a gene panel


# **create_gene_panel**
> GenePanelWriteResult create_gene_panel(tenant, create_gene_panel_request)

Create a gene panel

Creates a panel with its version 1. Requires the `can_manage_analysis_catalog` action.

`code` is immutable, saved in upper case and unique per tenant, case-insensitive (409). `gene_ids`
holds at least one Ensembl gene ID, each known (422, the unknown ones in `detail.gene_ids`).
The filters use the change when the call returns, unless `filters_refreshed` is false: the
change is saved, and must not be sent again.

### Example

* Bearer (JWT) Authentication (bearerauth):

```python
import radiant_python
from radiant_python.models.create_gene_panel_request import CreateGenePanelRequest
from radiant_python.models.gene_panel_write_result import GenePanelWriteResult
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
    api_instance = radiant_python.GenePanelsApi(api_client)
    tenant = 'tenant_example' # str | Tenant code
    create_gene_panel_request = radiant_python.CreateGenePanelRequest() # CreateGenePanelRequest | Gene panel to create

    try:
        # Create a gene panel
        api_response = api_instance.create_gene_panel(tenant, create_gene_panel_request)
        print("The response of GenePanelsApi->create_gene_panel:\n")
        pprint(api_response)
    except Exception as e:
        print("Exception when calling GenePanelsApi->create_gene_panel: %s\n" % e)
```



### Parameters


Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenant** | **str**| Tenant code | 
 **create_gene_panel_request** | [**CreateGenePanelRequest**](CreateGenePanelRequest.md)| Gene panel to create | 

### Return type

[**GenePanelWriteResult**](GenePanelWriteResult.md)

### Authorization

[bearerauth](../README.md#bearerauth)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: application/json

### HTTP response details

| Status code | Description | Response headers |
|-------------|-------------|------------------|
**201** | Created |  -  |
**400** | Bad Request |  -  |
**401** | Unauthorized |  -  |
**403** | Forbidden |  -  |
**404** | Not Found |  -  |
**409** | Conflict |  -  |
**422** | Unprocessable Entity |  -  |
**500** | Internal Server Error |  * X-Correlation-ID - Unique id correlating this error with the server-side log entry <br>  |

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **delete_gene_panel**
> GenePanelWriteResult delete_gene_panel(tenant, panel_id)

Delete a gene panel with its history

Deletes the panel and all its versions, for good. Requires the `can_manage_analysis_catalog` action. A panel that
the analysis catalog uses cannot be deleted (409, the codes of the analyses in `detail.analyses`).
The filters use the change when the call returns, unless `filters_refreshed` is false: the
change is saved, and must not be sent again.

### Example

* Bearer (JWT) Authentication (bearerauth):

```python
import radiant_python
from radiant_python.models.gene_panel_write_result import GenePanelWriteResult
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
    api_instance = radiant_python.GenePanelsApi(api_client)
    tenant = 'tenant_example' # str | Tenant code
    panel_id = 56 # int | Gene panel ID

    try:
        # Delete a gene panel with its history
        api_response = api_instance.delete_gene_panel(tenant, panel_id)
        print("The response of GenePanelsApi->delete_gene_panel:\n")
        pprint(api_response)
    except Exception as e:
        print("Exception when calling GenePanelsApi->delete_gene_panel: %s\n" % e)
```



### Parameters


Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenant** | **str**| Tenant code | 
 **panel_id** | **int**| Gene panel ID | 

### Return type

[**GenePanelWriteResult**](GenePanelWriteResult.md)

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
**409** | Conflict |  -  |
**500** | Internal Server Error |  * X-Correlation-ID - Unique id correlating this error with the server-side log entry <br>  |

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **export_gene_panels**
> str export_gene_panels(tenant, gene_panel_export_body, accept_language=accept_language)

Export gene panels to Excel

Returns a workbook of the versions asked for, or of the current one of each panel when none is: a
sheet that describes them, one sheet with the genes of each and, from two versions, a combined sheet
that tells which gene is in which (1 or 0). The headers follow the request language. At most 200
versions and 200,000 genes, all versions added up. Requires the `can_manage_analysis_catalog` or the `can_view_kb` action.

### Example

* Bearer (JWT) Authentication (bearerauth):

```python
import radiant_python
from radiant_python.models.gene_panel_export_body import GenePanelExportBody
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
    api_instance = radiant_python.GenePanelsApi(api_client)
    tenant = 'tenant_example' # str | Tenant code
    gene_panel_export_body = radiant_python.GenePanelExportBody() # GenePanelExportBody | Panels to export
    accept_language = 'accept_language_example' # str | Language of the headers and labels: fr, otherwise en (optional)

    try:
        # Export gene panels to Excel
        api_response = api_instance.export_gene_panels(tenant, gene_panel_export_body, accept_language=accept_language)
        print("The response of GenePanelsApi->export_gene_panels:\n")
        pprint(api_response)
    except Exception as e:
        print("Exception when calling GenePanelsApi->export_gene_panels: %s\n" % e)
```



### Parameters


Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenant** | **str**| Tenant code | 
 **gene_panel_export_body** | [**GenePanelExportBody**](GenePanelExportBody.md)| Panels to export | 
 **accept_language** | **str**| Language of the headers and labels: fr, otherwise en | [optional] 

### Return type

**str**

### Authorization

[bearerauth](../README.md#bearerauth)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: application/json, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet

### HTTP response details

| Status code | Description | Response headers |
|-------------|-------------|------------------|
**200** | xlsx workbook |  * Content-Disposition - attachment; filename&#x3D;&lt;MRN&gt;_&lt;case id&gt;_&lt;UTC timestamp&gt;.xlsx <br>  |
**400** | Bad Request |  -  |
**401** | Unauthorized |  -  |
**403** | Forbidden |  -  |
**404** | Not Found |  -  |
**500** | Internal Server Error |  * X-Correlation-ID - Unique id correlating this error with the server-side log entry <br>  |

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **get_gene_panel**
> GenePanelDetail get_gene_panel(tenant, panel_id)

Get a gene panel with its version history

Returns the panel and its versions, newest first, each with the genes added and removed since the
previous one. A panel of another tenant is not found. Requires the `can_manage_analysis_catalog` or the `can_view_kb` action.

### Example

* Bearer (JWT) Authentication (bearerauth):

```python
import radiant_python
from radiant_python.models.gene_panel_detail import GenePanelDetail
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
    api_instance = radiant_python.GenePanelsApi(api_client)
    tenant = 'tenant_example' # str | Tenant code
    panel_id = 56 # int | Gene panel ID

    try:
        # Get a gene panel with its version history
        api_response = api_instance.get_gene_panel(tenant, panel_id)
        print("The response of GenePanelsApi->get_gene_panel:\n")
        pprint(api_response)
    except Exception as e:
        print("Exception when calling GenePanelsApi->get_gene_panel: %s\n" % e)
```



### Parameters


Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenant** | **str**| Tenant code | 
 **panel_id** | **int**| Gene panel ID | 

### Return type

[**GenePanelDetail**](GenePanelDetail.md)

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

# **get_gene_panel_version_genes**
> List[GenePanelVersionGene] get_gene_panel_version_genes(tenant, panel_id, version)

List the genes of a version of a gene panel

Returns the genes ordered by symbol, as they were named when the version was saved, each with the
version since which the panel has it without interruption. Requires the `can_manage_analysis_catalog` or the `can_view_kb` action.

### Example

* Bearer (JWT) Authentication (bearerauth):

```python
import radiant_python
from radiant_python.models.gene_panel_version_gene import GenePanelVersionGene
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
    api_instance = radiant_python.GenePanelsApi(api_client)
    tenant = 'tenant_example' # str | Tenant code
    panel_id = 56 # int | Gene panel ID
    version = 56 # int | Version number

    try:
        # List the genes of a version of a gene panel
        api_response = api_instance.get_gene_panel_version_genes(tenant, panel_id, version)
        print("The response of GenePanelsApi->get_gene_panel_version_genes:\n")
        pprint(api_response)
    except Exception as e:
        print("Exception when calling GenePanelsApi->get_gene_panel_version_genes: %s\n" % e)
```



### Parameters


Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenant** | **str**| Tenant code | 
 **panel_id** | **int**| Gene panel ID | 
 **version** | **int**| Version number | 

### Return type

[**List[GenePanelVersionGene]**](GenePanelVersionGene.md)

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

# **get_gene_panels**
> List[GenePanelFilterValue] get_gene_panels(tenant)

List the tenant's gene panels for the filters

Returns every gene panel of the tenant, ordered by code: `key` is the code, `label` its
name in the request language (`Accept-Language`; the English name when the panel has no
French one), then its current version and the date of it, absent when the panel has no
gene. Requires the `can_search_case` action.

### Example

* Bearer (JWT) Authentication (bearerauth):

```python
import radiant_python
from radiant_python.models.gene_panel_filter_value import GenePanelFilterValue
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
    api_instance = radiant_python.GenePanelsApi(api_client)
    tenant = 'tenant_example' # str | Tenant code

    try:
        # List the tenant's gene panels for the filters
        api_response = api_instance.get_gene_panels(tenant)
        print("The response of GenePanelsApi->get_gene_panels:\n")
        pprint(api_response)
    except Exception as e:
        print("Exception when calling GenePanelsApi->get_gene_panels: %s\n" % e)
```



### Parameters


Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenant** | **str**| Tenant code | 

### Return type

[**List[GenePanelFilterValue]**](GenePanelFilterValue.md)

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
**500** | Internal Server Error |  * X-Correlation-ID - Unique id correlating this error with the server-side log entry <br>  |

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **list_gene_panel_hgnc_changes**
> List[GenePanelHgncChange] list_gene_panel_hgnc_changes(tenant)

List the genes of the current versions whose HGNC name changed

Returns each gene with the panels that have it. A gene is `renamed` when its current HGNC symbol is
not the one saved, `withdrawn` when HGNC withdrew it or merged it into another gene. A gene saved
without HGNC ID, as those of the panels older than the versioning, is never `withdrawn`. Nothing is
changed in the panels.
Requires the `can_manage_analysis_catalog` or the `can_view_kb` action.

### Example

* Bearer (JWT) Authentication (bearerauth):

```python
import radiant_python
from radiant_python.models.gene_panel_hgnc_change import GenePanelHgncChange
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
    api_instance = radiant_python.GenePanelsApi(api_client)
    tenant = 'tenant_example' # str | Tenant code

    try:
        # List the genes of the current versions whose HGNC name changed
        api_response = api_instance.list_gene_panel_hgnc_changes(tenant)
        print("The response of GenePanelsApi->list_gene_panel_hgnc_changes:\n")
        pprint(api_response)
    except Exception as e:
        print("Exception when calling GenePanelsApi->list_gene_panel_hgnc_changes: %s\n" % e)
```



### Parameters


Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenant** | **str**| Tenant code | 

### Return type

[**List[GenePanelHgncChange]**](GenePanelHgncChange.md)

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
**500** | Internal Server Error |  * X-Correlation-ID - Unique id correlating this error with the server-side log entry <br>  |

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **list_gene_panels**
> List[GenePanelSummary] list_gene_panels(tenant, gene=gene)

List the gene panels of the tenant with their current version

Returns every gene panel of the tenant, ordered by code, unpaged. With `gene`, returns only the
panels whose current version has this gene, by symbol or Ensembl gene ID, case ignored, and gives its
symbol in `matched_gene`. Requires the `can_manage_analysis_catalog` or the `can_view_kb` action.

### Example

* Bearer (JWT) Authentication (bearerauth):

```python
import radiant_python
from radiant_python.models.gene_panel_summary import GenePanelSummary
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
    api_instance = radiant_python.GenePanelsApi(api_client)
    tenant = 'tenant_example' # str | Tenant code
    gene = 'gene_example' # str | Gene symbol or Ensembl gene ID; keeps the panels that have it (optional)

    try:
        # List the gene panels of the tenant with their current version
        api_response = api_instance.list_gene_panels(tenant, gene=gene)
        print("The response of GenePanelsApi->list_gene_panels:\n")
        pprint(api_response)
    except Exception as e:
        print("Exception when calling GenePanelsApi->list_gene_panels: %s\n" % e)
```



### Parameters


Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenant** | **str**| Tenant code | 
 **gene** | **str**| Gene symbol or Ensembl gene ID; keeps the panels that have it | [optional] 

### Return type

[**List[GenePanelSummary]**](GenePanelSummary.md)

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
**500** | Internal Server Error |  * X-Correlation-ID - Unique id correlating this error with the server-side log entry <br>  |

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **match_gene_panel_genes**
> GenePanelMatch match_gene_panel_genes(tenant, gene_panel_match_body)

Find the genes that a list names

Splits the entries into those that name genes and the others. An entry is an Ensembl gene name or ID,
or a current or previous HGNC symbol that leads to one gene, case ignored. HGNC aliases are not
recognised. A symbol that several Ensembl genes share gives them all. Entries are trimmed and kept
once. Requires the `can_manage_analysis_catalog` action.

### Example

* Bearer (JWT) Authentication (bearerauth):

```python
import radiant_python
from radiant_python.models.gene_panel_match import GenePanelMatch
from radiant_python.models.gene_panel_match_body import GenePanelMatchBody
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
    api_instance = radiant_python.GenePanelsApi(api_client)
    tenant = 'tenant_example' # str | Tenant code
    gene_panel_match_body = radiant_python.GenePanelMatchBody() # GenePanelMatchBody | Entries to look up

    try:
        # Find the genes that a list names
        api_response = api_instance.match_gene_panel_genes(tenant, gene_panel_match_body)
        print("The response of GenePanelsApi->match_gene_panel_genes:\n")
        pprint(api_response)
    except Exception as e:
        print("Exception when calling GenePanelsApi->match_gene_panel_genes: %s\n" % e)
```



### Parameters


Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenant** | **str**| Tenant code | 
 **gene_panel_match_body** | [**GenePanelMatchBody**](GenePanelMatchBody.md)| Entries to look up | 

### Return type

[**GenePanelMatch**](GenePanelMatch.md)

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
**500** | Internal Server Error |  * X-Correlation-ID - Unique id correlating this error with the server-side log entry <br>  |

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **publish_gene_panel_version**
> GenePanelWriteResult publish_gene_panel_version(tenant, panel_id, publish_gene_panel_version_request)

Publish a new version of a gene panel

Gives the panel the genes listed, as its next version. Requires the `can_manage_analysis_catalog` action.

`base_version` is the version the change started from: 409 when it is no longer the current one, so
that nobody overwrites the version of someone else. A list with the genes of the current version gives
400. `gene_ids` holds at least one Ensembl gene ID, each known or already in the panel (422, the
unknown ones in `detail.gene_ids`).
The filters use the change when the call returns, unless `filters_refreshed` is false: the
change is saved, and must not be sent again.

### Example

* Bearer (JWT) Authentication (bearerauth):

```python
import radiant_python
from radiant_python.models.gene_panel_write_result import GenePanelWriteResult
from radiant_python.models.publish_gene_panel_version_request import PublishGenePanelVersionRequest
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
    api_instance = radiant_python.GenePanelsApi(api_client)
    tenant = 'tenant_example' # str | Tenant code
    panel_id = 56 # int | Gene panel ID
    publish_gene_panel_version_request = radiant_python.PublishGenePanelVersionRequest() # PublishGenePanelVersionRequest | Genes of the new version

    try:
        # Publish a new version of a gene panel
        api_response = api_instance.publish_gene_panel_version(tenant, panel_id, publish_gene_panel_version_request)
        print("The response of GenePanelsApi->publish_gene_panel_version:\n")
        pprint(api_response)
    except Exception as e:
        print("Exception when calling GenePanelsApi->publish_gene_panel_version: %s\n" % e)
```



### Parameters


Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenant** | **str**| Tenant code | 
 **panel_id** | **int**| Gene panel ID | 
 **publish_gene_panel_version_request** | [**PublishGenePanelVersionRequest**](PublishGenePanelVersionRequest.md)| Genes of the new version | 

### Return type

[**GenePanelWriteResult**](GenePanelWriteResult.md)

### Authorization

[bearerauth](../README.md#bearerauth)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: application/json

### HTTP response details

| Status code | Description | Response headers |
|-------------|-------------|------------------|
**201** | Created |  -  |
**400** | Bad Request |  -  |
**401** | Unauthorized |  -  |
**403** | Forbidden |  -  |
**404** | Not Found |  -  |
**409** | Conflict |  -  |
**422** | Unprocessable Entity |  -  |
**500** | Internal Server Error |  * X-Correlation-ID - Unique id correlating this error with the server-side log entry <br>  |

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **put_gene_panels**
> GenePanelUploadResult put_gene_panels(tenant, file, strict=strict)

Upload the genes of the tenant's gene panels

Sets the genes of the tenant's panels from the attached `.tsv` file. A panel whose genes
change gets a new version; its previous versions stay in its history. A panel of the file
that the tenant already has (same code, any case), such as a panel of the analysis
catalog, keeps its name and settings. A new code creates a panel named by its code. A
panel missing from the file is left as it is.
The change is all or nothing, and the genes are available for variant filtering when
the call returns. Requires the `can_manage_analysis_catalog` action.
Sending the same file again gives the same result, so a retry is safe.

File: UTF-8 TSV, max 10 MiB, one row per gene, with a header row. Column `symbol` holds
the gene symbol, column `panels` the comma-separated codes of the panels the gene is
in. Other columns, such as `version`, are ignored. A missing column, an empty or
duplicate symbol, a bad panel code, or two codes that differ only by case give 400,
with the line in `detail.line`.

Each symbol must be a known gene (an Ensembl gene ID is also accepted). A row with an
unknown gene is skipped and returned in `warnings`, and a panel left without any gene is
not changed; with `strict=true` the file is rejected instead (422, the rows in
`detail.warnings`).

### Example

* Bearer (JWT) Authentication (bearerauth):

```python
import radiant_python
from radiant_python.models.gene_panel_upload_result import GenePanelUploadResult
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
    api_instance = radiant_python.GenePanelsApi(api_client)
    tenant = 'tenant_example' # str | Tenant code
    file = None # bytearray | 
    strict = True # bool | Reject the file when a row matches no Ensembl gene (optional)

    try:
        # Upload the genes of the tenant's gene panels
        api_response = api_instance.put_gene_panels(tenant, file, strict=strict)
        print("The response of GenePanelsApi->put_gene_panels:\n")
        pprint(api_response)
    except Exception as e:
        print("Exception when calling GenePanelsApi->put_gene_panels: %s\n" % e)
```



### Parameters


Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenant** | **str**| Tenant code | 
 **file** | **bytearray**|  | 
 **strict** | **bool**| Reject the file when a row matches no Ensembl gene | [optional] 

### Return type

[**GenePanelUploadResult**](GenePanelUploadResult.md)

### Authorization

[bearerauth](../README.md#bearerauth)

### HTTP request headers

 - **Content-Type**: multipart/form-data
 - **Accept**: application/json

### HTTP response details

| Status code | Description | Response headers |
|-------------|-------------|------------------|
**200** | OK |  -  |
**400** | Bad Request |  -  |
**401** | Unauthorized |  -  |
**403** | Forbidden |  -  |
**413** | Request Entity Too Large |  -  |
**422** | Unprocessable Entity |  -  |
**500** | Internal Server Error |  * X-Correlation-ID - Unique id correlating this error with the server-side log entry <br>  |

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **update_gene_panel**
> object update_gene_panel(tenant, panel_id, update_gene_panel_request)

Edit the label and the description of a gene panel

Replaces the label and the description: an omitted optional field is cleared. The code and the genes
stay, and no version is created. Requires the `can_manage_analysis_catalog` action. Returns an empty 200.

### Example

* Bearer (JWT) Authentication (bearerauth):

```python
import radiant_python
from radiant_python.models.update_gene_panel_request import UpdateGenePanelRequest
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
    api_instance = radiant_python.GenePanelsApi(api_client)
    tenant = 'tenant_example' # str | Tenant code
    panel_id = 56 # int | Gene panel ID
    update_gene_panel_request = radiant_python.UpdateGenePanelRequest() # UpdateGenePanelRequest | Desired label and description

    try:
        # Edit the label and the description of a gene panel
        api_response = api_instance.update_gene_panel(tenant, panel_id, update_gene_panel_request)
        print("The response of GenePanelsApi->update_gene_panel:\n")
        pprint(api_response)
    except Exception as e:
        print("Exception when calling GenePanelsApi->update_gene_panel: %s\n" % e)
```



### Parameters


Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenant** | **str**| Tenant code | 
 **panel_id** | **int**| Gene panel ID | 
 **update_gene_panel_request** | [**UpdateGenePanelRequest**](UpdateGenePanelRequest.md)| Desired label and description | 

### Return type

**object**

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

