# radiant_python.AnalysisCatalogApi

All URIs are relative to *http://localhost*

Method | HTTP request | Description
------------- | ------------- | -------------
[**create_analysis_catalog**](AnalysisCatalogApi.md#create_analysis_catalog) | **POST** /{tenant}/analysis_catalog | Create an analysis
[**delete_analysis_catalog**](AnalysisCatalogApi.md#delete_analysis_catalog) | **DELETE** /{tenant}/analysis_catalog/{code} | Delete an analysis
[**get_analysis_catalog**](AnalysisCatalogApi.md#get_analysis_catalog) | **GET** /{tenant}/analysis_catalog/{code} | Get one analysis of the tenant&#39;s catalog
[**list_analysis_catalog**](AnalysisCatalogApi.md#list_analysis_catalog) | **GET** /{tenant}/analysis_catalog | List the tenant&#39;s analysis catalog
[**update_analysis_catalog**](AnalysisCatalogApi.md#update_analysis_catalog) | **PUT** /{tenant}/analysis_catalog/{code} | Edit an analysis


# **create_analysis_catalog**
> object create_analysis_catalog(tenant, create_analysis_catalog_request)

Create an analysis

Creates an analysis in the catalog of the tenant in the path. Requires the
`can_manage_analysis_catalog` action. Returns an empty 201.

`code` is immutable after creation and unique per tenant, case-insensitive (409).
`priority_code` defaults to `routine`. Each diagnosis lab must be a diagnostic
laboratory of the tenant, `primary_condition` a MONDO term and each phenotype an HPO
term (422). Phenotypes keep their order.

### Example

* Bearer (JWT) Authentication (bearerauth):

```python
import radiant_python
from radiant_python.models.create_analysis_catalog_request import CreateAnalysisCatalogRequest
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
    api_instance = radiant_python.AnalysisCatalogApi(api_client)
    tenant = 'tenant_example' # str | Tenant code
    create_analysis_catalog_request = radiant_python.CreateAnalysisCatalogRequest() # CreateAnalysisCatalogRequest | Analysis to create

    try:
        # Create an analysis
        api_response = api_instance.create_analysis_catalog(tenant, create_analysis_catalog_request)
        print("The response of AnalysisCatalogApi->create_analysis_catalog:\n")
        pprint(api_response)
    except Exception as e:
        print("Exception when calling AnalysisCatalogApi->create_analysis_catalog: %s\n" % e)
```



### Parameters


Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenant** | **str**| Tenant code | 
 **create_analysis_catalog_request** | [**CreateAnalysisCatalogRequest**](CreateAnalysisCatalogRequest.md)| Analysis to create | 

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
**201** | Created |  -  |
**400** | Bad Request |  -  |
**401** | Unauthorized |  -  |
**403** | Forbidden |  -  |
**409** | Conflict |  -  |
**422** | Unprocessable Entity |  -  |
**500** | Internal Server Error |  * X-Correlation-ID - Unique id correlating this error with the server-side log entry <br>  |

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **delete_analysis_catalog**
> delete_analysis_catalog(tenant, code)

Delete an analysis

Deletes the analysis with the code in the path (case-insensitive). Requires the
`can_manage_analysis_catalog` action. Returns an empty 204. An analysis that a case
uses cannot be deleted (409).

### Example

* Bearer (JWT) Authentication (bearerauth):

```python
import radiant_python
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
    api_instance = radiant_python.AnalysisCatalogApi(api_client)
    tenant = 'tenant_example' # str | Tenant code
    code = 'code_example' # str | Analysis code

    try:
        # Delete an analysis
        api_instance.delete_analysis_catalog(tenant, code)
    except Exception as e:
        print("Exception when calling AnalysisCatalogApi->delete_analysis_catalog: %s\n" % e)
```



### Parameters


Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenant** | **str**| Tenant code | 
 **code** | **str**| Analysis code | 

### Return type

void (empty response body)

### Authorization

[bearerauth](../README.md#bearerauth)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: application/json

### HTTP response details

| Status code | Description | Response headers |
|-------------|-------------|------------------|
**204** | No Content |  -  |
**401** | Unauthorized |  -  |
**403** | Forbidden |  -  |
**404** | Not Found |  -  |
**409** | Conflict |  -  |
**500** | Internal Server Error |  * X-Correlation-ID - Unique id correlating this error with the server-side log entry <br>  |

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **get_analysis_catalog**
> AnalysisCatalogResult get_analysis_catalog(tenant, code)

Get one analysis of the tenant's catalog

Returns the analysis with the code in the path (case-insensitive), in the shape the
list serves it. Requires the `can_manage_analysis_catalog` action. An analysis of
another tenant is not found.

### Example

* Bearer (JWT) Authentication (bearerauth):

```python
import radiant_python
from radiant_python.models.analysis_catalog_result import AnalysisCatalogResult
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
    api_instance = radiant_python.AnalysisCatalogApi(api_client)
    tenant = 'tenant_example' # str | Tenant code
    code = 'code_example' # str | Analysis code

    try:
        # Get one analysis of the tenant's catalog
        api_response = api_instance.get_analysis_catalog(tenant, code)
        print("The response of AnalysisCatalogApi->get_analysis_catalog:\n")
        pprint(api_response)
    except Exception as e:
        print("Exception when calling AnalysisCatalogApi->get_analysis_catalog: %s\n" % e)
```



### Parameters


Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenant** | **str**| Tenant code | 
 **code** | **str**| Analysis code | 

### Return type

[**AnalysisCatalogResult**](AnalysisCatalogResult.md)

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

# **list_analysis_catalog**
> List[AnalysisCatalogResult] list_analysis_catalog(tenant)

List the tenant's analysis catalog

Returns every analysis of the tenant in the path, sorted by code, with the values a
case of it gets by default. Requires the `can_manage_analysis_catalog` action. The
catalog is small, so it is returned unpaged. The panel is read-only here.

### Example

* Bearer (JWT) Authentication (bearerauth):

```python
import radiant_python
from radiant_python.models.analysis_catalog_result import AnalysisCatalogResult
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
    api_instance = radiant_python.AnalysisCatalogApi(api_client)
    tenant = 'tenant_example' # str | Tenant code

    try:
        # List the tenant's analysis catalog
        api_response = api_instance.list_analysis_catalog(tenant)
        print("The response of AnalysisCatalogApi->list_analysis_catalog:\n")
        pprint(api_response)
    except Exception as e:
        print("Exception when calling AnalysisCatalogApi->list_analysis_catalog: %s\n" % e)
```



### Parameters


Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenant** | **str**| Tenant code | 

### Return type

[**List[AnalysisCatalogResult]**](AnalysisCatalogResult.md)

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

# **update_analysis_catalog**
> object update_analysis_catalog(tenant, code, update_analysis_catalog_request)

Edit an analysis

Replaces the editable fields of the analysis with the code in the path
(case-insensitive). Requires the `can_manage_analysis_catalog` action. Returns an
empty 200.

Full replacement, not a patch: an omitted optional field is cleared, and the labs and
phenotypes listed become the whole lists. The code, the panel and the description
stay as they are. A lab removed here stays the lab of the cases that have it. Same
reference checks as the creation (422).

### Example

* Bearer (JWT) Authentication (bearerauth):

```python
import radiant_python
from radiant_python.models.update_analysis_catalog_request import UpdateAnalysisCatalogRequest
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
    api_instance = radiant_python.AnalysisCatalogApi(api_client)
    tenant = 'tenant_example' # str | Tenant code
    code = 'code_example' # str | Analysis code
    update_analysis_catalog_request = radiant_python.UpdateAnalysisCatalogRequest() # UpdateAnalysisCatalogRequest | Desired state of the analysis

    try:
        # Edit an analysis
        api_response = api_instance.update_analysis_catalog(tenant, code, update_analysis_catalog_request)
        print("The response of AnalysisCatalogApi->update_analysis_catalog:\n")
        pprint(api_response)
    except Exception as e:
        print("Exception when calling AnalysisCatalogApi->update_analysis_catalog: %s\n" % e)
```



### Parameters


Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenant** | **str**| Tenant code | 
 **code** | **str**| Analysis code | 
 **update_analysis_catalog_request** | [**UpdateAnalysisCatalogRequest**](UpdateAnalysisCatalogRequest.md)| Desired state of the analysis | 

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
**422** | Unprocessable Entity |  -  |
**500** | Internal Server Error |  * X-Correlation-ID - Unique id correlating this error with the server-side log entry <br>  |

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

