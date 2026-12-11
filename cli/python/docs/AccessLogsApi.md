# radiant_python.AccessLogsApi

All URIs are relative to *http://localhost*

Method | HTTP request | Description
------------- | ------------- | -------------
[**export_access_logs**](AccessLogsApi.md#export_access_logs) | **GET** /{tenant}/access_logs/export | Export the tenant&#39;s access log as CSV
[**list_access_logs**](AccessLogsApi.md#list_access_logs) | **GET** /{tenant}/access_logs | Search the tenant&#39;s access log


# **export_access_logs**
> str export_access_logs(tenant, user_id=user_id, role=role, actor=actor, change_types=change_types, var_from=var_from, to=to, accept_language=accept_language)

Export the tenant's access log as CSV

Returns, as a CSV file, every access change of the tenant in the path that the search
returns for the same criteria, over all its pages, from the most recent to the
oldest: one row per change, one per changed field of an update. UTF-8 with a byte
order mark; a cell that a spreadsheet would run as a formula starts with `'`. Requires
the `can_see_auth_audit_log` action.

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
    api_instance = radiant_python.AccessLogsApi(api_client)
    tenant = 'tenant_example' # str | Tenant code
    user_id = 'user_id_example' # str | Member's user id; keeps the grants of that member (optional)
    role = 'role_example' # str | Role code; keeps the role, its actions and its grants (optional)
    actor = 'actor_example' # str | Actor, as returned in `actor.value` (e.g. `user:<user id>`, `cmd:create-user`) (optional)
    change_types = 'change_types_example' # str | Comma-separated types of change among members, role_grants, role_definitions and organizations; keeps any of them (optional)
    var_from = 'var_from_example' # str | RFC 3339 time; keeps the changes made at or after it (optional)
    to = 'to_example' # str | RFC 3339 time; keeps the changes made before it (optional)
    accept_language = 'accept_language_example' # str | Language of the role names: fr, otherwise en (optional)

    try:
        # Export the tenant's access log as CSV
        api_response = api_instance.export_access_logs(tenant, user_id=user_id, role=role, actor=actor, change_types=change_types, var_from=var_from, to=to, accept_language=accept_language)
        print("The response of AccessLogsApi->export_access_logs:\n")
        pprint(api_response)
    except Exception as e:
        print("Exception when calling AccessLogsApi->export_access_logs: %s\n" % e)
```



### Parameters


Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenant** | **str**| Tenant code | 
 **user_id** | **str**| Member&#39;s user id; keeps the grants of that member | [optional] 
 **role** | **str**| Role code; keeps the role, its actions and its grants | [optional] 
 **actor** | **str**| Actor, as returned in &#x60;actor.value&#x60; (e.g. &#x60;user:&lt;user id&gt;&#x60;, &#x60;cmd:create-user&#x60;) | [optional] 
 **change_types** | **str**| Comma-separated types of change among members, role_grants, role_definitions and organizations; keeps any of them | [optional] 
 **var_from** | **str**| RFC 3339 time; keeps the changes made at or after it | [optional] 
 **to** | **str**| RFC 3339 time; keeps the changes made before it | [optional] 
 **accept_language** | **str**| Language of the role names: fr, otherwise en | [optional] 

### Return type

**str**

### Authorization

[bearerauth](../README.md#bearerauth)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: application/json, text/csv

### HTTP response details

| Status code | Description | Response headers |
|-------------|-------------|------------------|
**200** | CSV file |  * Content-Disposition - attachment; filename&#x3D;&lt;MRN&gt;_&lt;case id&gt;_&lt;UTC timestamp&gt;.xlsx <br>  |
**400** | Bad Request |  -  |
**401** | Unauthorized |  -  |
**403** | Forbidden |  -  |
**500** | Internal Server Error |  * X-Correlation-ID - Unique id correlating this error with the server-side log entry <br>  |

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **list_access_logs**
> AccessLogSearchResponse list_access_logs(tenant, user_id=user_id, role=role, actor=actor, change_types=change_types, var_from=var_from, to=to, limit=limit, offset=offset, page_index=page_index)

Search the tenant's access log

Returns the access changes of the tenant in the path (members, role grants, role
definitions, organizations), grouped into operations: the changes written in one
transaction, such as one request or one command run. Operations come from the most
recent to the oldest. With a criterion, an operation holds only its matching changes.
Requires the `can_see_auth_audit_log` action. `count` is the number of matching
operations, before pagination.

### Example

* Bearer (JWT) Authentication (bearerauth):

```python
import radiant_python
from radiant_python.models.access_log_search_response import AccessLogSearchResponse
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
    api_instance = radiant_python.AccessLogsApi(api_client)
    tenant = 'tenant_example' # str | Tenant code
    user_id = 'user_id_example' # str | Member's user id; keeps the grants of that member (optional)
    role = 'role_example' # str | Role code; keeps the role, its actions and its grants (optional)
    actor = 'actor_example' # str | Actor, as returned in `actor.value` (e.g. `user:<user id>`, `cmd:create-user`) (optional)
    change_types = 'change_types_example' # str | Comma-separated types of change among members, role_grants, role_definitions and organizations; keeps any of them (optional)
    var_from = 'var_from_example' # str | RFC 3339 time; keeps the changes made at or after it (optional)
    to = 'to_example' # str | RFC 3339 time; keeps the changes made before it (optional)
    limit = 56 # int | Page size (default 25, capped at 200) (optional)
    offset = 56 # int | Number of operations to skip (optional)
    page_index = 56 # int | Page to return, as an alternative to offset (optional)

    try:
        # Search the tenant's access log
        api_response = api_instance.list_access_logs(tenant, user_id=user_id, role=role, actor=actor, change_types=change_types, var_from=var_from, to=to, limit=limit, offset=offset, page_index=page_index)
        print("The response of AccessLogsApi->list_access_logs:\n")
        pprint(api_response)
    except Exception as e:
        print("Exception when calling AccessLogsApi->list_access_logs: %s\n" % e)
```



### Parameters


Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenant** | **str**| Tenant code | 
 **user_id** | **str**| Member&#39;s user id; keeps the grants of that member | [optional] 
 **role** | **str**| Role code; keeps the role, its actions and its grants | [optional] 
 **actor** | **str**| Actor, as returned in &#x60;actor.value&#x60; (e.g. &#x60;user:&lt;user id&gt;&#x60;, &#x60;cmd:create-user&#x60;) | [optional] 
 **change_types** | **str**| Comma-separated types of change among members, role_grants, role_definitions and organizations; keeps any of them | [optional] 
 **var_from** | **str**| RFC 3339 time; keeps the changes made at or after it | [optional] 
 **to** | **str**| RFC 3339 time; keeps the changes made before it | [optional] 
 **limit** | **int**| Page size (default 25, capped at 200) | [optional] 
 **offset** | **int**| Number of operations to skip | [optional] 
 **page_index** | **int**| Page to return, as an alternative to offset | [optional] 

### Return type

[**AccessLogSearchResponse**](AccessLogSearchResponse.md)

### Authorization

[bearerauth](../README.md#bearerauth)

### HTTP request headers

 - **Content-Type**: Not defined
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

