using System.Collections.Generic;

namespace EorzeaTags
{
    public record AddItemRequest(string magic, string tag);
    public record ModifyItemTagsRequest(string magic, string[] add, string[] remove);
}
