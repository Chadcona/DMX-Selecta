// Test-only Node adapter. All buffers belong to the calling JS thread.
#include <node_api.h>
#include "bands.h"

static napi_value process(napi_env env, napi_callback_info info) {
    size_t argc = 2, len[2], offset;
    napi_value args[2], buffers[2], result;
    napi_typedarray_type kind;
    void *data[2];
    bool same;
    if (napi_get_cb_info(env, info, &argc, args, NULL, NULL) != napi_ok || argc != 2) goto invalid;
    for (int i=0; i<2; ++i) {
        bool regular;
        if (napi_get_typedarray_info(env, args[i], &kind, &len[i], &data[i], &buffers[i], &offset) != napi_ok ||
            kind != (i ? napi_float64_array : napi_int16_array) || !data[i] ||
            napi_is_arraybuffer(env, buffers[i], &regular) != napi_ok || !regular) goto invalid;
    }
    if (napi_strict_equals(env, buffers[0], buffers[1], &same) != napi_ok || same ||
        len[1]!=80 || !len[0] || len[0]%2 || len[0]>192000) goto invalid;
    if (selecta_bands(data[0],len[0],data[1],len[1]) || blood_cdylib_last_trap()) {
        napi_throw_error(env,NULL,"Blood filter failed");
        return NULL;
    }
    napi_get_undefined(env,&result);
    return result;
invalid:
    napi_throw_type_error(env,NULL,"Expected separate stereo Int16 PCM and Float64[80] state");
    return NULL;
}
static void leave(void *unused) { (void)unused; blood_thread_leave(); }
NAPI_MODULE_INIT() {
    (void)exports;
    blood_thread_enter();
    napi_add_env_cleanup_hook(env,leave,NULL);
    napi_value fn;
    napi_create_function(env,"process",NAPI_AUTO_LENGTH,process,NULL,&fn);
    return fn;
}
