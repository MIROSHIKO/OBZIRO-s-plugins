cmake_minimum_required(VERSION 3.22)
project(notflixjni C)

set(BLOOD_SO ${CMAKE_CURRENT_SOURCE_DIR}/../jniLibs/${ANDROID_ABI}/libnotflix_core.so)

add_library(notflix_jni SHARED jni_shim.c)
target_link_libraries(notflix_jni ${BLOOD_SO} log)
