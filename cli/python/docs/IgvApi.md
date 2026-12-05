# radiant_python.IgvApi

All URIs are relative to *http://localhost*

Method | HTTP request | Description
------------- | ------------- | -------------
[**get_igv**](IgvApi.md#get_igv) | **GET** /{tenant}/igv/{case_id} | Get IGV
[**get_igv_public_tracks**](IgvApi.md#get_igv_public_tracks) | **GET** /{tenant}/igv/public_tracks | Get IGV public tracks


# **get_igv**
> IGVTracks get_igv(tenant, case_id)

Get IGV

Get IGV tracks for a case: its alignment, CNV, Seg, BAF, ROH and capture targets files,
and the public reference tracks, all presigned

### Example

* Bearer (JWT) Authentication (bearerauth):

```python
import radiant_python
from radiant_python.models.igv_tracks import IGVTracks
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
    api_instance = radiant_python.IgvApi(api_client)
    tenant = 'tenant_example' # str | Tenant code
    case_id = 'case_id_example' # str | Case ID

    try:
        # Get IGV
        api_response = api_instance.get_igv(tenant, case_id)
        print("The response of IgvApi->get_igv:\n")
        pprint(api_response)
    except Exception as e:
        print("Exception when calling IgvApi->get_igv: %s\n" % e)
```



### Parameters


Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenant** | **str**| Tenant code | 
 **case_id** | **str**| Case ID | 

### Return type

[**IGVTracks**](IGVTracks.md)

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

# **get_igv_public_tracks**
> Dict[str, IGVPublicTrack] get_igv_public_tracks(tenant)

Get IGV public tracks

Get the public reference tracks of IGV (ClinVar, DGV, ...), presigned and keyed by file id.
Empty when no public tracks prefix is configured.

### Example

* Bearer (JWT) Authentication (bearerauth):

```python
import radiant_python
from radiant_python.models.igv_public_track import IGVPublicTrack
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
    api_instance = radiant_python.IgvApi(api_client)
    tenant = 'tenant_example' # str | Tenant code

    try:
        # Get IGV public tracks
        api_response = api_instance.get_igv_public_tracks(tenant)
        print("The response of IgvApi->get_igv_public_tracks:\n")
        pprint(api_response)
    except Exception as e:
        print("Exception when calling IgvApi->get_igv_public_tracks: %s\n" % e)
```



### Parameters


Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenant** | **str**| Tenant code | 

### Return type

[**Dict[str, IGVPublicTrack]**](IGVPublicTrack.md)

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

