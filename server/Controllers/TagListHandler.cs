using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Net;

namespace EorzeaTags
{
    [ApiController]
    [Route("tags")]
    public class TagListHandler : ControllerBase
    {
        [HttpGet]
        public ActionResult<List<Tag>> ReturnTags()
        {
            using(SqlManager sql = new SqlManager())
            {
                var result = Ok(sql.TagSelect());
                Response.Headers["Cache-Control"] = "max-age=" + TimeSpan.FromHours(6).TotalSeconds;
                return result;
            }
            
        }
    }
}