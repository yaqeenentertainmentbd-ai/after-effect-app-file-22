'use strict';

/**************************************************************************************************
 *
 * ADOBE SYSTEMS INCORPORATED
 * Copyright 2013 Adobe Systems Incorporated
 * All Rights Reserved.
 *
 * NOTICE:  Adobe permits you to use, modify, and distribute this file in accordance with the
 * terms of the Adobe license agreement accompanying it.  If you have received this file from a
 * source other than Adobe, then your use, modification, or distribution of it requires the prior
 * written permission of Adobe.
 *
 **************************************************************************************************/

/** NGLInterface - v10.2.0 */

/**
 * @class AAMStatus
 * Stores status information for the Adobe Application Manager.
 * All values must use UTF-8 encoded chars.
 *
 * @param status   The authorization status.
 * @param callerId The caller ID, a unique ID for your application created by PlugPlug. The ID identifies the service that made the original request.
 * @param payload  For future use.
 *
 * @return An \c AAMStatus object.
 **/
function AAMStatus(status, callerId, payload) {
    this.status = status;
    this.callerId = callerId;
    this.payload = payload;
}

/**
 * @class NGLInterface
 * This is the entry point to the Adobe Identity Management Service (IMS) toolkit library.
 * Instantiate this class, and use the object to:
 * <ul>
 * <li>Retrieve a subscription access token for a particular service.</li>
 * <li>Retrieve a list of users who are registered on this device.</li>
 * <li>Invoke Adobe Application Manager (AAM) to interact with user if needed.</li>
 * </ul>
 * Most requests include a session reference, which is returned from a connection request,
 * and an NGL client ID, which uniquely identifies your service and service context. When
 * developing a CS Extension, you must register with the NGL team to receive your client ID.
 *
 * @return The \c NGLInterface object for an IMS session.
 */
function NGLInterface() {}

/**
 * Registers a  handler for a CS event. The handler is a callback function that is
 * passed a single parameter, the \c #CSEvent object containing detailed information
 * about the event.
 *
 * You must register callback functions to handle the results of asynchronous calls
 * to the \c NGLInterface methods.
 *
 * @param type      The event-type  constant.
 * @param listener  The JavaScript handler function for the event.
 */
NGLInterface.prototype.addEventListener = function (type, listener) {
    window.__adobe_cep__.addEventListener(type, listener);
};

/**
 * Removes the handler associated with a CS event.
 *
 * @param type      The event-type  constant.
 * @param listener  The JavaScript handler function that was registered for the event.
 */
NGLInterface.prototype.removeEventListener = function (type, listener) {
    window.__adobe_cep__.removeEventListener(type, listener);
};

/**
 * Requests an access token from IMS for a given user and service.
 *
 * This function is asynchronous. To handle the result, register a callback for the event
 * NGLInterface.events.imsFetchAccessTokenWithStatus
 * For event NGLInterface.events.imsFetchAccessTokenWithStatus, the event data is a JSON string
 * with format {"status":"0","details":{"toua":"...",...,"emailVerified":"false"}}.
 *
 * @see addEventListener()
 * @param clientID       The IMS client ID for your extension, assigned by the IMS team on registration.
 *                       This is the service-code value in the Renga Service Account Object for your client.
 * @param clientSecret   The client secret associated with the provided client ID
 * @param scope          (optional) A comma delimited list of services for which the refresh and access tokens are requested.
                         By default, this is 'openid,AdobeID'. Scope strings are case sensitive.
                         If the cached version of the refresh token does not match the
                         requested service scopes, a new refresh token is fetched.
                         To request your service's own SAO, add your service to the list;
                         for example,  'openid,AdobeID,browserlab'.
 * @param forceRefresh   (optional) A boolean flag, if true forces a refresh for the IMS access token.
                         Otherwise the cached value is returned. False by default.
 * @return               A boolean status. Returning true means only the call to imsFetchAccessToken function itself is successful.
 *						 Returning false means that failed to fetch access token.
 */
NGLInterface.prototype.imsFetchAccessToken = function (
    clientId,
    clientSecret,
    scope = '',
    forceRefresh = false
) {
    return window.__adobe_cep__.nglImsFetchAccessToken(
        clientId,
        clientSecret,
        scope,
        forceRefresh
    );
};

/**
 * Requests the IMSProfile from NGL for a given access token.
 *
 * This function is asynchronous. To handle the result, register a callback for the event
 * NGLInterface.events.imsFetchProfile
 *
 * @see addEventListener()
 * @param accessToken    The access token issued by IMS.
 * @param forceRefresh   (optional) A boolean flag, if true forces a refresh for the IMS profile. Otherwise the cached value is returne False by default.
 * @return               A boolean status. Returning true means only the call to imsFetchProfile function itself is successful.
 *						 Returning false means that failed to fetch access token.
 */
NGLInterface.prototype.imsFetchProfile = function (
    accessToken,
    forceRefresh = false
) {
    return window.__adobe_cep__.nglImsFetchProfile(accessToken, forceRefresh);
};

/**
 * Requests the continue token for a particular client ID with the provided access token.
 * If the redirectUri parameter is provided then a JumpURL will be created by appending the token to the URL.
 * This enables the support of SSO workflows from desktop to web.
 *
 * This function is asynchronous. To handle the result, register a callback for the event NGLInterface.events.imsFetchContinueToken
 * @see addEventListener()
 *
 * Since 10.2.0
 *
 * @param bearerToken       The access token issued by IMS.
 * @param targetClientId    The client ID needed for the destination.
 * @param redirectUri  (optional) The URL to jump to. It should be URL encoded.
 * @param scope        (optional) A comma delimited list of services for which the refresh token was requested.
 * @param responseType (optional) The IMS integration type the target has.
 *
 * @return A boolean status. Returning true means only the call to imsFetchContinueToken function itself is successful.
 *							Returning false means that failed to fetch continue token.
 */
NGLInterface.prototype.imsFetchContinueToken = function (
    bearerToken,
    targetClientId,
    redirectUri,
    scope,
    responseType
) {
    if (redirectUri === undefined || redirectUri === null) {
        redirectUri = '';
    }
    if (scope === undefined || scope === null) {
        scope = '';
    }
    if (responseType === undefined || responseType === null) {
        responseType = '';
    }

    var params = {};
    params.bearerToken = bearerToken;
    params.targetClientId = targetClientId;
    params.redirectUri = redirectUri;
    params.scope = scope;
    params.responseType = responseType;
    return JSON.parse(
        window.__adobe_cep__.invokeSync(
            'nglImsFetchContinueToken',
            JSON.stringify(params)
        )
    ).result;
};

/**
 * Retrieves the IMS user id that is currently logged in.
 *
 * Since 10.2.0
 *
 * @return The IMS user id for the currently logged in user.
 */
NGLInterface.prototype.imsGetCurrentUserId = function () {
    var userId = window.__adobe_cep__.getCurrentImsUserId();
    return userId;
};

/**
 * Retrieves the IMS user id that is currently logged in. This function
 * also takes care of the workarounds specified for some of the products:
 * https://wiki.corp.adobe.com/display/csxs/CEP+5.0+HTML+Extension+Cookbook#CEP5.0HTMLExtensionCookbook-GetthecurrentIMSUserID
 *
 * @param callback This function is asynchronous so provide a callback to handle the result.
 *
 * Since 10.2.0
 *
 * @return The IMS user id for the currently logged in user.
 */
NGLInterface.prototype.imsGetCurrentUserIdHelper = function (callback) {
    // different workflows for Ps, Ai and ID.
    var hostEnvironment = JSON.parse(window.__adobe_cep__.getHostEnvironment());
    var appName = hostEnvironment.appName;
    if (appName === 'ILST') {
        window.__adobe_cep__.evalScript('app.userGUID', function (result) {
            callback(result);
        });
    } else if (appName === 'IDSN') {
        window.__adobe_cep__.evalScript('app.userGuid', function (result) {
            callback(result);
        });
    } else if (appName === 'PHSP' || appName === 'PHXS') {
        window.__adobe_cep__.evalScript(
            "var getUserIdPhotoshop = function() {var userId = '';try {var bhnc = app.charIDToTypeID('bhnc');var ref = new ActionReference();ref.putProperty(app.charIDToTypeID('Prpr'), bhnc);ref.putEnumerated(app.charIDToTypeID('capp'), app.charIDToTypeID('Ordn'), app.charIDToTypeID('Trgt'));var appDesc = app.executeActionGet(ref);if (appDesc.hasKey(bhnc)) {userId = appDesc.getString(bhnc);}} catch (e) {}return userId;};",
            function (result) {
                window.__adobe_cep__.evalScript(
                    'getUserIdPhotoshop()',
                    function (result2) {
                        callback(result2);
                    }
                );
            }
        );
    } else {
        var userId = window.__adobe_cep__.getCurrentImsUserId();
        callback(userId);
    }
};

/**
 * Launches the Adobe Application Manager (AAM) AIR application.
 * If an error occurs when fetching an access token, this allows the user to
 * log in with their Adobe ID credentials, or accept new terms of use.
 *
 * This function is asynchronous. To handle the result, register a callback for the event IMSInterface.events.imsAAMIMSStatus.
 * The returned event contains an \c #AAMStatus object.
 * @see addEventListener()
 *
 * @param clientID       The IMS client ID for your extension, assigned by the IMS team.
 *               Matches the <code>serviceCode</code> value in the Service Account Object (SAO).
 * @param clientSecret       The client secret associated with the provided client ID.
 * @param redirectUri        The redirect URI registered with IMS
 * @param userAccountGuid    The unique person GUID for the Renga account, as returned in the response
                to the <code>fetchAccounts()</code> method.
 * @param serviceAccountGuid (optional, not currently used) A unique identifier for a Service Account Object (SAO).
 * @param scope          (optional) A comma delimited list of services for which the refresh token was requested.
 *
 * @return A boolean status. Returning true means only the call to showAAM function itself is successful. 
 *							Returning false means that failed to show AAM.
 */
NGLInterface.prototype.showAAM = function (
    clientId,
    clientSecret,
    redirectUri,
    userAccountGuid,
    serviceAccountGuid,
    scope
) {
    return window.__adobe_cep__.showAAM(
        clientId,
        clientSecret,
        redirectUri,
        userAccountGuid,
        serviceAccountGuid,
        scope
    );
};

NGLInterface.events = {
    imsFetchAccessToken:
        'com.adobe.csxs.events.internal.ims.FetchAccessTokenWithStatus',
    imsFetchContinueToken:
        'com.adobe.csxs.events.internal.ims.FetchAccessTokenWithStatus',
    imsFetchProfile:
        'com.adobe.csxs.events.internal.ims.FetchAccessTokenWithStatus',
};

NGLInterface.status = {
    SUCCESS: '0',
    RESULT_PENDING: '1',
    NOT_CONFIGURED: '2',
    ALREADY_CONFIGURED: '3',
    NOT_IMPLEMENTED: '4',
    INVALID_PARAM: '5',
    INVALID_CONFIG: '6',
    INVALID_NID: '7',
    INVALID_APP_ID_ERROR: '8',
    INVALID_APP_VERSION_ERROR: '9',
    INVALID_PROFILE_STATUS: '10',
    SIGNIN_UNAVAILABLE: '11',
    FEATURE_UNAVAILABLE: '12',
    INVALID_OPERATING_CONFIG: '13',
    TRANSIENT_BUILD_EXPIRED: '14',

    // Network stack related errors
    INVALID_URL: '101',
    NETWORK_ERROR: '102',
    PROXY_AUTH_REQUIRED: '103',
    UNAUTHORISED_SERVER_CALL: '104',
    HTTP_REQUEST_CANCELLED: '105',
    HTTP_REQUEST_TIMEDOUT: '106',
    HTTP_FAILURE: '107',
    HTTP_SSL_FAILURE: '108',
    HTTP_BAD_REQUEST: '109',
    NO_CONTENT: '110',

    // ASNP related errors
    EXCEPTION_RETRIEVING_LATEST_COP: '201',
    FAILED_TO_VERIFY_LATEST_COP: '202',
    FAILED_TO_PARSE_LATEST_COP: '203',
    COP_RETRIEVAL_FAILED: '204',
    FAILED_TO_SAVE_NGL_PROFILE_LOCALLY: '205',
    FAILED_TO_FETCH_PRINCIPAL: '206',
    FAILED_TO_FETCH_CACHED_NGL_PROFILE: '207',
    FAILED_TO_PARSE_CACHED_NGL_PROFILE: '208',
    FAILED_TO_DELETE_CACHED_NGL_PROFILE: '209',
    NGL_PROFILE_STORAGE_FAILURE: '210',
    DEVICE_ID_PRINCIPAL_MISMATCH: '211',
    LATEST_COP_PRINCIPAL_MISMATCH: '212',
    LATEST_COP_DEV_TOKEN_HASH_MISMATCH: '213',
    ACCESS_TOKEN_COULD_NOT_BE_FETCHED: '214',
    LATEST_COP_COULD_NOT_BE_SAVED_LOCALLY: '215',
    LATEST_COP_RUNTIME_MODE_MISMATCH: '216',
    LATEST_COP_APP_ID_MISMATCH: '217',
    PRINCIPAL_NOT_FOUND: '218',
    PRINCIPAL_STORAGE_FAILURE: '219',
    INVALID_DEVICE_TOKEN_TO_FETCH_ACCESS_TOKEN: '220', //The device token used to get Profile was invalidated
    CACHED_NGL_PROFILE_PRINCIPAL_MISMATCH: '221',
    RUNTIME_MODE_MISMATCH_IN_CACHED_NGL_PROFILE: '222',
    APP_ID_MISMATCH_IN_CACHED_NGL_PROFILE: '223',
    ACCESS_DENIED_TO_SAVE_NGL_PROFILE: '224',
    ACCESS_DENIED_TO_GET_CACHED_NGL_PROFILE: '225',
    ACCESS_DENIED_TO_DELETE_CACHED_NGL_PROFILE: '226',
    ACCESS_DENIED_IN_STORING_PRINCIPAL: '227',
    CACHED_NGL_PROFILE_NOT_FOUND: '228',
    WORKFLOW_RETRIEVAL_FAILED: '229',
    FAILED_TO_CREATE_REQUEST_BODY: '230',
    FAILED_TO_FETCH_SUSI_WF: '231',
    FAILED_TO_FETCH_WF: '232',
    FAILED_FETCH_IMS_JUMP_TOKEN: '233',
    FAILED_TO_PARSE_WF_JSON: '234',
    INVALID_WF_TYPE_IN_REPSONSE: '235',
    PARSING_ERROR: '236',
    STORAGE_PARSE_ERROR: '237',
    STORAGE_ACCESS_DENIED: '238',
    STORAGE_READ_ERROR: '239',
    STORAGE_WRITE_ERROR: '240',
    STORAGE_DELETE_ERROR: '241',
    STORAGE_DATA_NOT_FOUND: '242',
    STORAGE_INSUFFICIENT_MEMORY: '243',
    STORAGE_INSUFFICIENT_SIZE: '244',
    STORAGE_DATA_CONVERSION_ERROR: '245',
    STORAGE_DATA_RETRIEVAL_ERROR: '246',
    INVALID_ASNP_FRL_FILE: '247',
    CANNOT_FETCH_WITH_NGLU_NOTIFIED_TOKEN_TEMPORARILY:
        '248' /* we couldn't access the token, probably due to keychain lock */,
    SESSION_ID_MISMATCH: '249',
    FAILED_TO_LOAD_DATA_FROM_STORAGE_TO_MEMORY: '250',
    CLOCK_ROLLED_BACK: '251',
    CACHELIFETIME_ELAPSED: '252',
    NPDID_PRINCIPAL_MISMATCH: '253',
    EXCEPTION_ID_MISMATCH: '254',
    UNLICENSED_APP_DENY_COPS_CALL_PRINCIPAL_INVALID: '255',

    // Identity API errors
    IMS_ERROR_ACCESS_DENIED: '301',
    IMS_ERROR_INVALID_CLIENT: '302',
    IMS_ERROR_INVALID_GRANT: '303',
    IMS_ERROR_UNAUTHORIZED_CLIENT: '304',
    IMS_ERROR_UNSUPPORTED_RESPONSE_TYPE: '305',
    IMS_ERROR_INVALID_SCOPE: '306',
    IMS_ERROR_UNSUPPORTED_GRANT_TYPE: '307',
    IMS_ERROR_BAD_REQUEST: '308',
    IMS_ERROR_TOU_CHANGED: '309',
    IMS_ERROR_IN_REVOKE_DEVICE_TOKEN: '310',
    IMS_ERROR_TOU_NOT_CURRENT: '311',
    IMS_ERROR_EVS_INVALID: '312',
    IMS_ERROR_ACCT_ACT_REQ: '313',
    IMS_ERROR_ACCT_DISABLED: '314',
    IMS_ERROR_SUBS_ACT_REQ: '315',
    IMS_ERROR_SUBS_NO_SUB: '316',
    IMS_ERROR_JUMP_URL_HANDLING_REQUIRED: '317',
    IMS_ERROR_ACCT_PASSWORD_UPDATED: '318',
    IMS_ERROR_ACCT_MIGRATE: '319',
    IMS_ERROR_ACCT_DOB_AGE: '320',
    IMS_ERROR_ACCESS_DENIED_NON_T1: '321',
    IMS_ERROR_UNKNOWN_ERROR: '322',
    IMS_ERROR_ACCESS_DENIED_T1: '323',
    IMS_ERROR_RETRY_REQUEST: '324',

    // Profile related errors
    WORKFLOW_REQUIRED: '401',
    PROFILE_EXPIRED: '402',
    PROFILE_UNAVAILABLE: '403',
    PROFILE_DENIED: '404',
    PROFILE_OVERACTIVATED: '405',
    PROFILE_LOCALE_RECONFIGURE: '406',
    PROFILE_SIGNIN: '407',
    PROFILE_SIGNOUT: '408',
    //Internal
    PROFILE_REFRESH_NEEDED: '410',

    // Generic Errors
    INTERNAL_ERROR: '501',
    RUNTIME_ERROR: '502',
    GENERIC_FAILURE: '503',
    USER_ABORT: '504',

    /**< CEP Errors */
    IMSMANAGER_ERROR_EXCEPTION:
        '3000' /**< Error returned when an exception is thrown during processing in the event callback */,
    IMSMANAGER_ERROR_ENCODING:
        '3001' /**< Error returned if the inDetails information failed to be encoded into a Base64 string */,
    IMSMANAGER_SUCCESS_BROWSER_OPENED:
        '3002' /**< Status returned if CEP successfully opens the default browser with the SSO URL as part of the AttemptSSOJumpWorkflows API */,
    IMSMANAGER_ERROR_BROWSER_FAILED_TO_OPEN:
        '3003' /**< Status returned if CEP fails to open the SSO URL in the default browser */,

    NGLMANAGER_ERROR_EXCEPTION: '4000', // Error returned when an exception is thrown during processing in the FetchAccessToken callback
    NGLMANAGER_ERROR_ENCODING: '4001', // Error returned if the inDetails information failed to be encoded into a Base64 string

    IMS_UNKNOWN_ERROR: '0xFFFF',
};

// @deprecated Use NGLInterface.events directly.
NGLInterface.prototype.events = NGLInterface.events;
