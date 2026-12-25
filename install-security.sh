#!/bin/bash
set -euo pipefail
umask 077
cd "$(dirname "$0")"
if [[ $(uname -s) == Darwin ]];then echo "This sandbox requires Linux.";exit 1;fi
release=$PWD
export PATH=/usr/bin:/bin
base="$HOME/.local/share/localjoin98"
[[ $EUID != 0 ]] || exit 1
if [[ -x "$base/tools/usr/bin/bwrap" || -x /usr/bin/bwrap ]];then
 :
else
[[ $EUID != 0 ]] || { echo "Run as your desktop user."; exit 1; }
. /etc/os-release
case "${ID:-}" in
 debian|ubuntu)
  # Extract only signed repository packages. No root install or system service.
  base="$HOME/.local/share/localjoin98"
  mkdir -p "$base"
  cd "$base"
  temp=$(mktemp -d "$base/packages.XXXXXXXX")
  cd "$temp"
  mkdir deb tools
  cd deb
  packages=(bubblewrap libgomp1)
  plan=$(LC_ALL=C apt-get -s --no-install-recommends install "${packages[@]}")
  while read -r p;do [[ -z "$p" ]] || packages+=("$p");done < <(awk '/^Inst /{print $2}' <<<"$plan")
  apt-get download "${packages[@]}"
  for file in *.deb;do dpkg-deb -x "$file" ../tools;done
  cd ..
  tools/usr/bin/bwrap --version
  if [[ -e "$base/tools" ]];then echo "Existing tools preserved. Install bubblewrap through your distribution.";exit 1;fi
  mv -T tools "$base/tools"
  echo "LocalJoin security tools installed for this user."
  ;;
 fedora) sudo dnf install bubblewrap libgomp nodejs ;;
 arch|endeavouros) sudo pacman -S --needed gcc-libs bubblewrap nodejs ;;
 *) echo "Use your distribution's signed packages for bubblewrap, Node.js 22+ and libgomp. Then run start-linux.sh.";exit 2;;
esac
fi
cd "$release"
exec /bin/bash start-linux.sh --security-check
