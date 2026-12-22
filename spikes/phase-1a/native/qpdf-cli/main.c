/* The vcpkg port builds only qpdf's library. This is qpdf's own command line on top of it. */
#include <qpdf/qpdfjob-c.h>
#include <wchar.h>

#ifdef _WIN32
int wmain(int argc, wchar_t const* argv[]) { (void)argc; return qpdfjob_run_from_wide_argv(argv); }
#else
int main(int argc, char const* argv[]) { (void)argc; return qpdfjob_run_from_argv(argv); }
#endif
