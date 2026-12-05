using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.Hosting;
using System;

namespace EorzeaTags
{
    public class Program
    {
        public static void Main(string[] args)
        {
            if(string.IsNullOrEmpty(System.Environment.GetEnvironmentVariable("SQLCONNSTR_eorzea")))
            {
                throw new System.Exception("Connection string empty");
            }
            CreateHostBuilder(args).Build().Run();
        }

        public static IHostBuilder CreateHostBuilder(string[] args) =>
            Host.CreateDefaultBuilder(args)
                .ConfigureWebHostDefaults(webBuilder =>
                {
                    webBuilder.UseStartup<Startup>();
                });
    }
}
