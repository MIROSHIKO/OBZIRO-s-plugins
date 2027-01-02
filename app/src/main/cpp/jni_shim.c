#include <jni.h>
#include <stdint.h>

// Exported by the Blood core (notflix_core/lib.blood, @export("nf_stem_filter4")).
uint64_t nf_stem_filter4(double vocal, double music, double effect, uint8_t *out, uint64_t cap);

JNIEXPORT jstring JNICALL
Java_com_notflix_blood_MainActivity_stemFilter4(JNIEnv *env, jclass cls, jdouble v, jdouble m, jdouble e) {
    uint8_t buf[256];
    uint64_t n = nf_stem_filter4(v, m, e, buf, sizeof buf);
    if (n > sizeof buf - 1) n = sizeof buf - 1;
    buf[n] = 0;
    return (*env)->NewStringUTF(env, (const char *)buf);
}
