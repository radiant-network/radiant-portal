# radiant_python.PatientsApi

All URIs are relative to *http://localhost*

Method | HTTP request | Description
------------- | ------------- | -------------
[**autocomplete_patients**](PatientsApi.md#autocomplete_patients) | **GET** /{tenant}/patients/autocomplete | Get AutocompleteResult list of PCX patients matching prefix
[**lookup_patient**](PatientsApi.md#lookup_patient) | **GET** /{tenant}/patients/lookup | Look up a patient by organization and identifier
[**patient_entity**](PatientsApi.md#patient_entity) | **GET** /{tenant}/patients/{patient_key} | Get PatientEntity patient entity
[**patient_external_records**](PatientsApi.md#patient_external_records) | **GET** /{tenant}/patients/{patient_key}/external_records | Get PatientExternalRecords of a patient
[**patient_genomics**](PatientsApi.md#patient_genomics) | **GET** /{tenant}/patients/{patient_key}/genomics | Get PatientGenomics of a patient
[**patient_imaging**](PatientsApi.md#patient_imaging) | **GET** /{tenant}/patients/{patient_key}/imaging | Get PatientImaging of a patient
[**patient_laboratory**](PatientsApi.md#patient_laboratory) | **GET** /{tenant}/patients/{patient_key}/laboratory | Get PatientLaboratory of a patient
[**patient_processing_report_download_url**](PatientsApi.md#patient_processing_report_download_url) | **GET** /{tenant}/patients/{patient_key}/processing_report/download_url | Get a presigned URL to open the processing report of a patient
[**patient_treatments**](PatientsApi.md#patient_treatments) | **GET** /{tenant}/patients/{patient_key}/treatments | Get PatientTreatments of a patient
[**patient_trial_eligibilities**](PatientsApi.md#patient_trial_eligibilities) | **GET** /{tenant}/patients/{patient_key}/trial_eligibilities | Get PatientTrialEligibilities of a patient
[**patient_tumor_board**](PatientsApi.md#patient_tumor_board) | **GET** /{tenant}/patients/{patient_key}/tumor_board | Get PatientTumorBoard of a patient
[**patient_tumor_board_deck_download_url**](PatientsApi.md#patient_tumor_board_deck_download_url) | **GET** /{tenant}/patients/{patient_key}/tumor_board/deck/download_url | Get a presigned URL to download the tumor board deck of a patient
[**patient_tumor_board_report_download_url**](PatientsApi.md#patient_tumor_board_report_download_url) | **GET** /{tenant}/patients/{patient_key}/tumor_board/sessions/{session_id}/download_url | Get a presigned URL to download the report of a tumor board session
[**patients_filters**](PatientsApi.md#patients_filters) | **GET** /{tenant}/patients/filters | Get PatientFilters patient list filters
[**post_patient_batch**](PatientsApi.md#post_patient_batch) | **POST** /{tenant}/patients/batch | Create a new patient batch
[**put_patient_batch**](PatientsApi.md#put_patient_batch) | **PUT** /{tenant}/patients/batch | Update existing patients (batch)
[**search_patients**](PatientsApi.md#search_patients) | **POST** /{tenant}/patients/search | Search PCX patients


# **autocomplete_patients**
> List[AutocompleteResult] autocomplete_patients(tenant, prefix, limit=limit)

Get AutocompleteResult list of PCX patients matching prefix

Retrieve AutocompleteResult list matching prefix, of type patient_id or patient_name (names only where can_read_phi is true). A selected suggestion becomes a search criterion on the field named by its type.

### Example

* Bearer (JWT) Authentication (bearerauth):

```python
import radiant_python
from radiant_python.models.autocomplete_result import AutocompleteResult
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
    api_instance = radiant_python.PatientsApi(api_client)
    tenant = 'tenant_example' # str | Tenant code
    prefix = 'prefix_example' # str | Prefix
    limit = 'limit_example' # str | Limit (optional)

    try:
        # Get AutocompleteResult list of PCX patients matching prefix
        api_response = api_instance.autocomplete_patients(tenant, prefix, limit=limit)
        print("The response of PatientsApi->autocomplete_patients:\n")
        pprint(api_response)
    except Exception as e:
        print("Exception when calling PatientsApi->autocomplete_patients: %s\n" % e)
```



### Parameters


Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenant** | **str**| Tenant code | 
 **prefix** | **str**| Prefix | 
 **limit** | **str**| Limit | [optional] 

### Return type

[**List[AutocompleteResult]**](AutocompleteResult.md)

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

# **lookup_patient**
> PatientLookup lookup_patient(tenant, organization_code, submitter_patient_id)

Look up a patient by organization and identifier

Returns the patient of the organization with this identifier, or null when there is none. Requires can_read_pii at the organization. Leading and trailing spaces are trimmed.

### Example

* Bearer (JWT) Authentication (bearerauth):

```python
import radiant_python
from radiant_python.models.patient_lookup import PatientLookup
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
    api_instance = radiant_python.PatientsApi(api_client)
    tenant = 'tenant_example' # str | Tenant code
    organization_code = 'organization_code_example' # str | Organization code
    submitter_patient_id = 'submitter_patient_id_example' # str | Patient identifier at the organization

    try:
        # Look up a patient by organization and identifier
        api_response = api_instance.lookup_patient(tenant, organization_code, submitter_patient_id)
        print("The response of PatientsApi->lookup_patient:\n")
        pprint(api_response)
    except Exception as e:
        print("Exception when calling PatientsApi->lookup_patient: %s\n" % e)
```



### Parameters


Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenant** | **str**| Tenant code | 
 **organization_code** | **str**| Organization code | 
 **submitter_patient_id** | **str**| Patient identifier at the organization | 

### Return type

[**PatientLookup**](PatientLookup.md)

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

# **patient_entity**
> PatientEntity patient_entity(tenant, patient_key)

Get PatientEntity patient entity

Retrieve PatientEntity, the header, sidebar and overview of the patient page, by its patient_key. 404 for an unknown or malformed key, with no hint that the patient exists.

### Example

* Bearer (JWT) Authentication (bearerauth):

```python
import radiant_python
from radiant_python.models.patient_entity import PatientEntity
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
    api_instance = radiant_python.PatientsApi(api_client)
    tenant = 'tenant_example' # str | Tenant code
    patient_key = 'patient_key_example' # str | Patient key

    try:
        # Get PatientEntity patient entity
        api_response = api_instance.patient_entity(tenant, patient_key)
        print("The response of PatientsApi->patient_entity:\n")
        pprint(api_response)
    except Exception as e:
        print("Exception when calling PatientsApi->patient_entity: %s\n" % e)
```



### Parameters


Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenant** | **str**| Tenant code | 
 **patient_key** | **str**| Patient key | 

### Return type

[**PatientEntity**](PatientEntity.md)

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

# **patient_external_records**
> PatientExternalRecords patient_external_records(tenant, patient_key)

Get PatientExternalRecords of a patient

Retrieve PatientExternalRecords, the organizations linked to the patient through TEFCA or Carequality and the documents retrieved from them, by its patient_key. 404 for an unknown or malformed key, with no hint that the patient exists.

### Example

* Bearer (JWT) Authentication (bearerauth):

```python
import radiant_python
from radiant_python.models.patient_external_records import PatientExternalRecords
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
    api_instance = radiant_python.PatientsApi(api_client)
    tenant = 'tenant_example' # str | Tenant code
    patient_key = 'patient_key_example' # str | Patient key

    try:
        # Get PatientExternalRecords of a patient
        api_response = api_instance.patient_external_records(tenant, patient_key)
        print("The response of PatientsApi->patient_external_records:\n")
        pprint(api_response)
    except Exception as e:
        print("Exception when calling PatientsApi->patient_external_records: %s\n" % e)
```



### Parameters


Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenant** | **str**| Tenant code | 
 **patient_key** | **str**| Patient key | 

### Return type

[**PatientExternalRecords**](PatientExternalRecords.md)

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

# **patient_genomics**
> PatientGenomics patient_genomics(tenant, patient_key, accept_language=accept_language)

Get PatientGenomics of a patient

Retrieve PatientGenomics, the genomics tab of the patient page, by its patient_key. 404 for an unknown or malformed key, with no hint that the patient exists.

### Example

* Bearer (JWT) Authentication (bearerauth):

```python
import radiant_python
from radiant_python.models.patient_genomics import PatientGenomics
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
    api_instance = radiant_python.PatientsApi(api_client)
    tenant = 'tenant_example' # str | Tenant code
    patient_key = 'patient_key_example' # str | Patient key
    accept_language = 'accept_language_example' # str | Language of the analysis names: fr, otherwise en (optional)

    try:
        # Get PatientGenomics of a patient
        api_response = api_instance.patient_genomics(tenant, patient_key, accept_language=accept_language)
        print("The response of PatientsApi->patient_genomics:\n")
        pprint(api_response)
    except Exception as e:
        print("Exception when calling PatientsApi->patient_genomics: %s\n" % e)
```



### Parameters


Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenant** | **str**| Tenant code | 
 **patient_key** | **str**| Patient key | 
 **accept_language** | **str**| Language of the analysis names: fr, otherwise en | [optional] 

### Return type

[**PatientGenomics**](PatientGenomics.md)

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

# **patient_imaging**
> PatientImaging patient_imaging(tenant, patient_key)

Get PatientImaging of a patient

Retrieve PatientImaging, the imaging tab of the patient page, by its patient_key. 404 for an unknown or malformed key, with no hint that the patient exists.

### Example

* Bearer (JWT) Authentication (bearerauth):

```python
import radiant_python
from radiant_python.models.patient_imaging import PatientImaging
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
    api_instance = radiant_python.PatientsApi(api_client)
    tenant = 'tenant_example' # str | Tenant code
    patient_key = 'patient_key_example' # str | Patient key

    try:
        # Get PatientImaging of a patient
        api_response = api_instance.patient_imaging(tenant, patient_key)
        print("The response of PatientsApi->patient_imaging:\n")
        pprint(api_response)
    except Exception as e:
        print("Exception when calling PatientsApi->patient_imaging: %s\n" % e)
```



### Parameters


Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenant** | **str**| Tenant code | 
 **patient_key** | **str**| Patient key | 

### Return type

[**PatientImaging**](PatientImaging.md)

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

# **patient_laboratory**
> PatientLaboratory patient_laboratory(tenant, patient_key)

Get PatientLaboratory of a patient

Retrieve PatientLaboratory, the laboratory tab of the patient page, by its patient_key. 404 for an unknown or malformed key, with no hint that the patient exists.

### Example

* Bearer (JWT) Authentication (bearerauth):

```python
import radiant_python
from radiant_python.models.patient_laboratory import PatientLaboratory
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
    api_instance = radiant_python.PatientsApi(api_client)
    tenant = 'tenant_example' # str | Tenant code
    patient_key = 'patient_key_example' # str | Patient key

    try:
        # Get PatientLaboratory of a patient
        api_response = api_instance.patient_laboratory(tenant, patient_key)
        print("The response of PatientsApi->patient_laboratory:\n")
        pprint(api_response)
    except Exception as e:
        print("Exception when calling PatientsApi->patient_laboratory: %s\n" % e)
```



### Parameters


Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenant** | **str**| Tenant code | 
 **patient_key** | **str**| Patient key | 

### Return type

[**PatientLaboratory**](PatientLaboratory.md)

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

# **patient_processing_report_download_url**
> UtilsPreSignedURL patient_processing_report_download_url(tenant, patient_key)

Get a presigned URL to open the processing report of a patient

Retrieve a presigned URL of the CHARM processing report (a self-contained HTML page) of the patient. Requires can_read_pii at the patient's organization (403 otherwise, and for an unknown or malformed key). 404 for a patient without a report, or one the view masks.

### Example

* Bearer (JWT) Authentication (bearerauth):

```python
import radiant_python
from radiant_python.models.utils_pre_signed_url import UtilsPreSignedURL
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
    api_instance = radiant_python.PatientsApi(api_client)
    tenant = 'tenant_example' # str | Tenant code
    patient_key = 'patient_key_example' # str | Patient key

    try:
        # Get a presigned URL to open the processing report of a patient
        api_response = api_instance.patient_processing_report_download_url(tenant, patient_key)
        print("The response of PatientsApi->patient_processing_report_download_url:\n")
        pprint(api_response)
    except Exception as e:
        print("Exception when calling PatientsApi->patient_processing_report_download_url: %s\n" % e)
```



### Parameters


Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenant** | **str**| Tenant code | 
 **patient_key** | **str**| Patient key | 

### Return type

[**UtilsPreSignedURL**](UtilsPreSignedURL.md)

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

# **patient_treatments**
> PatientTreatments patient_treatments(tenant, patient_key)

Get PatientTreatments of a patient

Retrieve PatientTreatments, the treatments tab of the patient page, by its patient_key. 404 for an unknown or malformed key, with no hint that the patient exists.

### Example

* Bearer (JWT) Authentication (bearerauth):

```python
import radiant_python
from radiant_python.models.patient_treatments import PatientTreatments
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
    api_instance = radiant_python.PatientsApi(api_client)
    tenant = 'tenant_example' # str | Tenant code
    patient_key = 'patient_key_example' # str | Patient key

    try:
        # Get PatientTreatments of a patient
        api_response = api_instance.patient_treatments(tenant, patient_key)
        print("The response of PatientsApi->patient_treatments:\n")
        pprint(api_response)
    except Exception as e:
        print("Exception when calling PatientsApi->patient_treatments: %s\n" % e)
```



### Parameters


Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenant** | **str**| Tenant code | 
 **patient_key** | **str**| Patient key | 

### Return type

[**PatientTreatments**](PatientTreatments.md)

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

# **patient_trial_eligibilities**
> PatientTrialEligibilities patient_trial_eligibilities(tenant, patient_key)

Get PatientTrialEligibilities of a patient

Retrieve PatientTrialEligibilities, the eligibility verdicts BRIM extracted from the patient's notes, by its patient_key. 404 for an unknown or malformed key, with no hint that the patient exists.

### Example

* Bearer (JWT) Authentication (bearerauth):

```python
import radiant_python
from radiant_python.models.patient_trial_eligibilities import PatientTrialEligibilities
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
    api_instance = radiant_python.PatientsApi(api_client)
    tenant = 'tenant_example' # str | Tenant code
    patient_key = 'patient_key_example' # str | Patient key

    try:
        # Get PatientTrialEligibilities of a patient
        api_response = api_instance.patient_trial_eligibilities(tenant, patient_key)
        print("The response of PatientsApi->patient_trial_eligibilities:\n")
        pprint(api_response)
    except Exception as e:
        print("Exception when calling PatientsApi->patient_trial_eligibilities: %s\n" % e)
```



### Parameters


Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenant** | **str**| Tenant code | 
 **patient_key** | **str**| Patient key | 

### Return type

[**PatientTrialEligibilities**](PatientTrialEligibilities.md)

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

# **patient_tumor_board**
> PatientTumorBoard patient_tumor_board(tenant, patient_key)

Get PatientTumorBoard of a patient

Retrieve PatientTumorBoard, the tumor board sessions of the patient and whether the caller can download its presentation deck, by its patient_key. 404 for an unknown or malformed key, with no hint that the patient exists.

### Example

* Bearer (JWT) Authentication (bearerauth):

```python
import radiant_python
from radiant_python.models.patient_tumor_board import PatientTumorBoard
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
    api_instance = radiant_python.PatientsApi(api_client)
    tenant = 'tenant_example' # str | Tenant code
    patient_key = 'patient_key_example' # str | Patient key

    try:
        # Get PatientTumorBoard of a patient
        api_response = api_instance.patient_tumor_board(tenant, patient_key)
        print("The response of PatientsApi->patient_tumor_board:\n")
        pprint(api_response)
    except Exception as e:
        print("Exception when calling PatientsApi->patient_tumor_board: %s\n" % e)
```



### Parameters


Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenant** | **str**| Tenant code | 
 **patient_key** | **str**| Patient key | 

### Return type

[**PatientTumorBoard**](PatientTumorBoard.md)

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

# **patient_tumor_board_deck_download_url**
> UtilsPreSignedURL patient_tumor_board_deck_download_url(tenant, patient_key)

Get a presigned URL to download the tumor board deck of a patient

Retrieve a presigned URL of the patient's tumor board presentation deck. Requires can_read_pii at the patient's organization (403 otherwise, and for an unknown or malformed key). 404 for a patient without a deck, or one the view masks.

### Example

* Bearer (JWT) Authentication (bearerauth):

```python
import radiant_python
from radiant_python.models.utils_pre_signed_url import UtilsPreSignedURL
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
    api_instance = radiant_python.PatientsApi(api_client)
    tenant = 'tenant_example' # str | Tenant code
    patient_key = 'patient_key_example' # str | Patient key

    try:
        # Get a presigned URL to download the tumor board deck of a patient
        api_response = api_instance.patient_tumor_board_deck_download_url(tenant, patient_key)
        print("The response of PatientsApi->patient_tumor_board_deck_download_url:\n")
        pprint(api_response)
    except Exception as e:
        print("Exception when calling PatientsApi->patient_tumor_board_deck_download_url: %s\n" % e)
```



### Parameters


Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenant** | **str**| Tenant code | 
 **patient_key** | **str**| Patient key | 

### Return type

[**UtilsPreSignedURL**](UtilsPreSignedURL.md)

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

# **patient_tumor_board_report_download_url**
> UtilsPreSignedURL patient_tumor_board_report_download_url(tenant, patient_key, session_id)

Get a presigned URL to download the report of a tumor board session

Retrieve a presigned URL of the report of one of the patient's tumor board sessions. Requires can_read_pii at the patient's organization (403 otherwise, and for an unknown or malformed key). 404 for an unknown or malformed session, a session without a report, or one the view masks.

### Example

* Bearer (JWT) Authentication (bearerauth):

```python
import radiant_python
from radiant_python.models.utils_pre_signed_url import UtilsPreSignedURL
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
    api_instance = radiant_python.PatientsApi(api_client)
    tenant = 'tenant_example' # str | Tenant code
    patient_key = 'patient_key_example' # str | Patient key
    session_id = 56 # int | Tumor board session id

    try:
        # Get a presigned URL to download the report of a tumor board session
        api_response = api_instance.patient_tumor_board_report_download_url(tenant, patient_key, session_id)
        print("The response of PatientsApi->patient_tumor_board_report_download_url:\n")
        pprint(api_response)
    except Exception as e:
        print("Exception when calling PatientsApi->patient_tumor_board_report_download_url: %s\n" % e)
```



### Parameters


Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenant** | **str**| Tenant code | 
 **patient_key** | **str**| Patient key | 
 **session_id** | **int**| Tumor board session id | 

### Return type

[**UtilsPreSignedURL**](UtilsPreSignedURL.md)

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

# **patients_filters**
> PatientFilters patients_filters(tenant)

Get PatientFilters patient list filters

Retrieve PatientFilters patient list filters

### Example

* Bearer (JWT) Authentication (bearerauth):

```python
import radiant_python
from radiant_python.models.patient_filters import PatientFilters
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
    api_instance = radiant_python.PatientsApi(api_client)
    tenant = 'tenant_example' # str | Tenant code

    try:
        # Get PatientFilters patient list filters
        api_response = api_instance.patients_filters(tenant)
        print("The response of PatientsApi->patients_filters:\n")
        pprint(api_response)
    except Exception as e:
        print("Exception when calling PatientsApi->patients_filters: %s\n" % e)
```



### Parameters


Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenant** | **str**| Tenant code | 

### Return type

[**PatientFilters**](PatientFilters.md)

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

# **post_patient_batch**
> CreateBatchResponse post_patient_batch(tenant, create_patient_batch_body, dry_run=dry_run)

Create a new patient batch

Create a new patient batch.
A patient whose JHN and date of birth match a person of the tenant is linked to that person: its stored identity is kept, and the first name, last name and sex sent are ignored. A JHN already used is not rejected.

### Example

* Bearer (JWT) Authentication (bearerauth):

```python
import radiant_python
from radiant_python.models.create_batch_response import CreateBatchResponse
from radiant_python.models.create_patient_batch_body import CreatePatientBatchBody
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
    api_instance = radiant_python.PatientsApi(api_client)
    tenant = 'tenant_example' # str | Tenant code
    create_patient_batch_body = radiant_python.CreatePatientBatchBody() # CreatePatientBatchBody | Create Body
    dry_run = False # bool | Dry Run (optional) (default to False)

    try:
        # Create a new patient batch
        api_response = api_instance.post_patient_batch(tenant, create_patient_batch_body, dry_run=dry_run)
        print("The response of PatientsApi->post_patient_batch:\n")
        pprint(api_response)
    except Exception as e:
        print("Exception when calling PatientsApi->post_patient_batch: %s\n" % e)
```



### Parameters


Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenant** | **str**| Tenant code | 
 **create_patient_batch_body** | [**CreatePatientBatchBody**](CreatePatientBatchBody.md)| Create Body | 
 **dry_run** | **bool**| Dry Run | [optional] [default to False]

### Return type

[**CreateBatchResponse**](CreateBatchResponse.md)

### Authorization

[bearerauth](../README.md#bearerauth)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: application/json

### HTTP response details

| Status code | Description | Response headers |
|-------------|-------------|------------------|
**202** | Accepted |  -  |
**400** | Bad Request |  -  |
**401** | Unauthorized |  -  |
**403** | Forbidden |  -  |
**500** | Internal Server Error |  * X-Correlation-ID - Unique id correlating this error with the server-side log entry <br>  |

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **put_patient_batch**
> CreateBatchResponse put_patient_batch(tenant, create_patient_batch_body, dry_run=dry_run)

Update existing patients (batch)

Update existing patients — each patient is looked up by (patient_organization_code, submitter_patient_id).
A patient not found is reported as a validation error and left untouched.
The identity fields (JHN, names, sex, date of birth) are ignored: they belong to the person, which patients of other organizations may share.

### Example

* Bearer (JWT) Authentication (bearerauth):

```python
import radiant_python
from radiant_python.models.create_batch_response import CreateBatchResponse
from radiant_python.models.create_patient_batch_body import CreatePatientBatchBody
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
    api_instance = radiant_python.PatientsApi(api_client)
    tenant = 'tenant_example' # str | Tenant code
    create_patient_batch_body = radiant_python.CreatePatientBatchBody() # CreatePatientBatchBody | Update Body
    dry_run = False # bool | Dry Run (optional) (default to False)

    try:
        # Update existing patients (batch)
        api_response = api_instance.put_patient_batch(tenant, create_patient_batch_body, dry_run=dry_run)
        print("The response of PatientsApi->put_patient_batch:\n")
        pprint(api_response)
    except Exception as e:
        print("Exception when calling PatientsApi->put_patient_batch: %s\n" % e)
```



### Parameters


Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenant** | **str**| Tenant code | 
 **create_patient_batch_body** | [**CreatePatientBatchBody**](CreatePatientBatchBody.md)| Update Body | 
 **dry_run** | **bool**| Dry Run | [optional] [default to False]

### Return type

[**CreateBatchResponse**](CreateBatchResponse.md)

### Authorization

[bearerauth](../README.md#bearerauth)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: application/json

### HTTP response details

| Status code | Description | Response headers |
|-------------|-------------|------------------|
**202** | Accepted |  -  |
**400** | Bad Request |  -  |
**401** | Unauthorized |  -  |
**403** | Forbidden |  -  |
**500** | Internal Server Error |  * X-Correlation-ID - Unique id correlating this error with the server-side log entry <br>  |

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **search_patients**
> PatientsSearchResponse search_patients(tenant, list_body_with_criteria)

Search PCX patients

Search PCX patients. Default sort: can_read_phi desc, organization_code asc, patient_id asc. Filterable fields: vital_status, organization_code, cns_diagnosis_category, cns_integrated_diagnosis, patient_id and patient_name (the latter only matches rows where can_read_phi is true).

### Example

* Bearer (JWT) Authentication (bearerauth):

```python
import radiant_python
from radiant_python.models.list_body_with_criteria import ListBodyWithCriteria
from radiant_python.models.patients_search_response import PatientsSearchResponse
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
    api_instance = radiant_python.PatientsApi(api_client)
    tenant = 'tenant_example' # str | Tenant code
    list_body_with_criteria = radiant_python.ListBodyWithCriteria() # ListBodyWithCriteria | List Body

    try:
        # Search PCX patients
        api_response = api_instance.search_patients(tenant, list_body_with_criteria)
        print("The response of PatientsApi->search_patients:\n")
        pprint(api_response)
    except Exception as e:
        print("Exception when calling PatientsApi->search_patients: %s\n" % e)
```



### Parameters


Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenant** | **str**| Tenant code | 
 **list_body_with_criteria** | [**ListBodyWithCriteria**](ListBodyWithCriteria.md)| List Body | 

### Return type

[**PatientsSearchResponse**](PatientsSearchResponse.md)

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

