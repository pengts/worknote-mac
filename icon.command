#!/bin/zsh
set -eu
cd "${0:A:h}"
folder=$(/usr/bin/mktemp -d "${TMPDIR:-/tmp}/worknote-icon.XXXXXXXX")
/bin/mkdir "$folder/WorkNote.iconset"
/usr/bin/osascript -l JavaScript src/icon.js "$folder/WorkNote.iconset"
# Store lossless PNG representations for 1x and 2x displays.
/usr/bin/perl -e '
my ($folder) = @ARGV;
my @ids = qw(icp4 ic11 icp5 ic12 ic07 ic13 ic08 ic14 ic09 ic10);
my $body = "";
for my $side (16, 32, 128, 256, 512) {
    for my $retina ("", "\@2x") {
        my $id = shift @ids;
        open(my $f, "<:raw", "$folder/icon_${side}x${side}$retina.png") or die $!;
        local $/; my $img = <$f>;
        $body .= $id . pack("N", 8 + length $img) . $img;
    }
}
print "icns", pack("N", 8 + length $body), $body;
' "$folder/WorkNote.iconset" > WorkNote.icns
/usr/bin/sips -g pixelWidth -g pixelHeight WorkNote.icns
