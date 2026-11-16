-- Return active session IDs, user IDs, logins and remaining TTL.
local cursor = '0'
local result = {}
local prefix = 'orbit:session:'
local suffix = ':login'
local pattern = ARGV[1] or (prefix .. '*' .. suffix)
local count = tonumber(ARGV[2]) or 100

repeat
  local page = redis.call('SCAN', cursor, 'MATCH', pattern, 'COUNT', count)
  cursor = page[1]

  for _, login_key in ipairs(page[2]) do
    local login = redis.call('GET', login_key)
    if login then
      local session_id_start = string.len(prefix) + 1
      local session_id_end = -string.len(suffix) - 1
      local session_id = string.sub(login_key, session_id_start, session_id_end)
      local session_key = prefix .. session_id
      local user_id = redis.call('GET', session_key)
      local ttl = redis.call('TTL', session_key)

      if user_id and ttl > 0 then
        table.insert(result, { session_id, user_id, login, ttl })
      end
    end
  end
until cursor == '0'

table.sort(result, function(first, second)
  return first[1] < second[1]
end)

return result
