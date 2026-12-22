cmake_minimum_required(VERSION 3.24)
project(qpdf_cli LANGUAGES C CXX)
find_package(qpdf CONFIG REQUIRED)
add_executable(qpdf main.c)
# The library is C++, so the final link has to be too.
set_target_properties(qpdf PROPERTIES LINKER_LANGUAGE CXX)
target_link_libraries(qpdf PRIVATE qpdf::libqpdf)
# qpdf names zlib and libjpeg without saying where vcpkg put them.
target_link_directories(qpdf PRIVATE "${VCPKG_INSTALLED_DIR}/${VCPKG_TARGET_TRIPLET}/lib")
if(WIN32)
  target_link_options(qpdf PRIVATE /ENTRY:wmainCRTStartup)
endif()
