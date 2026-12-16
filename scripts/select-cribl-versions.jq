# Input: Cribl's version manifest (https://cdn.cribl.io/dl/cribl_version_urls.json).
# --arg override: the caller's cribl_versions input; used unchanged when not empty.
# --slurpfile pack: the pack's package.json; versions below its minLogStreamVersion are skipped,
# because Cribl refuses to install the pack on them.
# Output: the newest stable release (required) plus the newest patch of each of the four previous minors.
if $override != "" then
  ($override | fromjson)
  | if type == "array" and length > 0 then . else error("cribl_versions must be a non-empty JSON array") end
else
  ($pack[0].minLogStreamVersion // "0.0.0" | split(".") | map(tonumber)) as $floor
  | map(.version | select(test("^[0-9]+\\.[0-9]+\\.[0-9]+$")) | split(".") | map(tonumber))
  | group_by(.[0:2]) | map(max) | sort | map(select(. >= $floor)) | .[-5:] | reverse
  | to_entries | map({version: (.value | map(tostring) | join(".")), required: (.key == 0)})
  | if length == 0 then error("no stable Cribl version at or above the pack minLogStreamVersion") else . end
end
