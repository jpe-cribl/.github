# Input: Cribl's version manifest (https://cdn.cribl.io/dl/cribl_version_urls.json).
# --arg override: the caller's cribl_versions input; used unchanged when not empty.
# --slurpfile pack: the pack's package.json, for its minLogStreamVersion.
# Output: the newest patch of each of the five newest minors, plus the oldest release that
# minLogStreamVersion allows. Every version at or above minLogStreamVersion is required.
def stable_version:
  type == "string" and test("\\A(0|[1-9][0-9]*)(\\.(0|[1-9][0-9]*)){2}\\z");

if $override != "" then
  ($override | fromjson)
  | if type != "array" or length == 0 then
      error("cribl_versions must be a non-empty JSON array")
    elif any(.[]; type != "object" or keys != ["required", "version"]
                  or (.version | stable_version | not) or (.required | type != "boolean")) then
      error("each cribl_versions entry must contain only a MAJOR.MINOR.PATCH version and a boolean required")
    elif any(.[]; .required) then .
    else error("cribl_versions must include at least one required version")
    end
else
  ($pack[0].minLogStreamVersion // "0.0.0" | split(".") | map(tonumber)) as $floor
  | map(.version | select(stable_version) | split(".") | map(tonumber))
  | (map(select(. >= $floor)) | min
     // error("no stable Cribl version at or above the pack minLogStreamVersion")) as $oldest
  | (group_by(.[0:2]) | map(max) | sort | .[-5:]) + [$oldest]
  | unique | reverse
  | map({version: (map(tostring) | join(".")), required: (. >= $floor)})
end
