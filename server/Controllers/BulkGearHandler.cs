using Microsoft.AspNetCore.Mvc;
using System.Collections.Generic;
using System.Net.Mime;
using System.Text.Json;

namespace EorzeaTags.Controllers
{
    [ApiController]
    [Route("bulk")]
    public class BulkGearHandler : ControllerBase
    {
        [HttpPost]
        public ActionResult<List<TaggedItem>> HandleBulk(List<Item> items)
        {
            //need to accept the json given by 
            using (SqlManager sql = new SqlManager())
            {
                List<TaggedItem> result = [];
                foreach(var item in items)
                {
                    result.Add(new TaggedItem(item.set, item.slot, sql.GetItemTags(item)));
                }
                return Ok(result);
            }

        }
    }
}
