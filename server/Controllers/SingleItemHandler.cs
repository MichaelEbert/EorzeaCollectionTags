using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Mvc;
using System;
using System.Buffers.Text;
using System.Collections.Generic;
using System.Diagnostics;
using System.Net;

namespace EorzeaTags
{
    [ApiController]
    [Route("gearset/{set}/{slot}")]
    public class SingleItemHandler : ControllerBase
    {
        [HttpGet]
        public ActionResult<List<string>> ReturnTags(string set, string slot)
        {
            using(SqlManager sql = new SqlManager())
            {
                var result = sql.GetItemTags(new Item(set, slot));
                return Ok(result);
            }
        }

        [HttpPatch]
        public ActionResult ModifyTags(string set, string slot, ModifyItemTagsRequest tagReq)
        {
            if(tagReq.magic.Length != 44)
            {
                return Unauthorized();
            }

            byte[] apiKey = Convert.FromBase64String(tagReq.magic);
            using (SqlManager sql = new SqlManager())
            {
                if(sql.SelectUser(apiKey) == null)
                {
                    return Unauthorized();
                }

                bool result = true;
                if (sql.SelectItem(set, slot) == null)
                {
                    result = sql.InsertItem(set, slot);
                }

                if (result)
                {
                    foreach (string tag in tagReq.add)
                    {
                        result |= sql.AddItemTag(set, slot, tag);
                    }
                    foreach(string tag in tagReq.remove)
                    {
                        result |= sql.RemoveItemTag(set, slot, tag);
                    }
                }
                else
                {
                    return BadRequest("Add Tag Failed");
                }

                if (result)
                {
                    return Ok("success");
                }
                return BadRequest();
            }
        }

        [HttpPut]
        public ActionResult AddTags(string set, string slot, AddItemRequest tag)
        {
            if (tag.magic.Length != 44)
            {
                return Unauthorized();
            }

            byte[] apiKey = Convert.FromBase64String(tag.magic);
            using (SqlManager sql = new SqlManager())
                {
                if (sql.SelectUser(apiKey) == null)
                {
                    return Unauthorized();
                }
                bool result = true ;
                    if(tag.tag == "" || sql.SelectItem(set, slot) == null)
                    {
                        result = sql.InsertItem(set, slot);
                    }
                    
                    if(result)
                    {
                        result = sql.AddItemTag(set, slot, tag.tag);
                    }
                    else
                    {
                        return BadRequest("Add Tag Failed");
                    }

                    if(result)
                    {
                        return Ok("success");
                    }
                    return BadRequest();
                }
        }

        [HttpDelete]
        public ActionResult RemoveTag(string set, string slot, AddItemRequest tag)
        {
            if (tag.magic.Length != 44)
            {
                return Unauthorized();
            }

            byte[] apiKey = Convert.FromBase64String(tag.magic);
            using (SqlManager sql = new SqlManager())
                {
                if (sql.SelectUser(apiKey) == null)
                {
                    return Unauthorized();
                }
                bool result = sql.RemoveItemTag(set, slot, tag.tag);

                    if (result)
                    {
                        return Ok("success");
                    }
                    return BadRequest();
                }
            }
    }
}