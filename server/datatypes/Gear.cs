using System.Collections.Generic;

namespace EorzeaTags
{
    public record Item(string set, string slot);
    public record TaggedItem(string set, string slot, List<string> tags) : Item(set, slot);
}
