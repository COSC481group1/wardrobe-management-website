using WardrobeBackend.Entities;

namespace WardrobeBackend.Domain;

public class ClothingRequirement
{
    public Category Category { get; set; }
    public string Reason { get; set; } = string.Empty;

    public bool RequiresWarmLayer { get; set; }
}