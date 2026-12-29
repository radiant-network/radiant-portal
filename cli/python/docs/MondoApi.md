# radiant_python.MondoApi

All URIs are relative to *http://localhost*

Method | HTTP request | Description
------------- | ------------- | -------------
[**mondo_term_auto_complete**](MondoApi.md#mondo_term_auto_complete) | **GET** /{tenant}/mondo/autocomplete | Get AutoCompleteTerm list of matching input string with highlighted
[**mondo_tree**](MondoApi.md#mondo_tree) | **GET** /{tenant}/mondo/tree | Get the MONDO human disease sub-tree


# **mondo_term_auto_complete**
> List[AutoCompleteTerm] mondo_term_auto_complete(tenant, prefix, limit=limit)

Get AutoCompleteTerm list of matching input string with highlighted

Retrieve AutoCompleteTerm list of mondo terms matching input string with highlighted

### Example

* Bearer (JWT) Authentication (bearerauth):

```python
import radiant_python
from radiant_python.models.auto_complete_term import AutoCompleteTerm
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
    api_instance = radiant_python.MondoApi(api_client)
    tenant = 'tenant_example' # str | Tenant code
    prefix = 'prefix_example' # str | Prefix
    limit = 'limit_example' # str | Limit (optional)

    try:
        # Get AutoCompleteTerm list of matching input string with highlighted
        api_response = api_instance.mondo_term_auto_complete(tenant, prefix, limit=limit)
        print("The response of MondoApi->mondo_term_auto_complete:\n")
        pprint(api_response)
    except Exception as e:
        print("Exception when calling MondoApi->mondo_term_auto_complete: %s\n" % e)
```



### Parameters


Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenant** | **str**| Tenant code | 
 **prefix** | **str**| Prefix | 
 **limit** | **str**| Limit | [optional] 

### Return type

[**List[AutoCompleteTerm]**](AutoCompleteTerm.md)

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

# **mondo_tree**
> List[TreeTerm] mondo_tree(tenant)

Get the MONDO human disease sub-tree

Retrieve every MONDO term under MONDO:0700096 (human disease), root included, each with its direct parents inside that sub-tree. A term with several parents is listed once. Names are in English.

### Example

* Bearer (JWT) Authentication (bearerauth):

```python
import radiant_python
from radiant_python.models.tree_term import TreeTerm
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
    api_instance = radiant_python.MondoApi(api_client)
    tenant = 'tenant_example' # str | Tenant code

    try:
        # Get the MONDO human disease sub-tree
        api_response = api_instance.mondo_tree(tenant)
        print("The response of MondoApi->mondo_tree:\n")
        pprint(api_response)
    except Exception as e:
        print("Exception when calling MondoApi->mondo_tree: %s\n" % e)
```



### Parameters


Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenant** | **str**| Tenant code | 

### Return type

[**List[TreeTerm]**](TreeTerm.md)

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

